package com.academic.erp.service;

import com.academic.erp.dto.EmployeeDto;
import com.academic.erp.dto.EmployeeForm;
import com.academic.erp.entity.Department;
import com.academic.erp.entity.Employee;
import com.academic.erp.exception.BadRequestException;
import com.academic.erp.exception.BusinessConflictException;
import com.academic.erp.exception.ResourceNotFoundException;
import com.academic.erp.repository.DepartmentRepository;
import com.academic.erp.repository.EmployeeRepository;
import com.academic.erp.storage.PhotoStorageService;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.util.Locale;
import java.util.Set;

@Service
public class EmployeeService {
    private static final Set<String> SORT_FIELDS = Set.of(
            "employeeId", "firstName", "lastName", "email", "title", "createdAt"
    );

    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final PhotoStorageService photoStorageService;
    private final JdbcTemplate jdbcTemplate;
    private final EntityManager entityManager;

    public EmployeeService(EmployeeRepository employeeRepository,
                           DepartmentRepository departmentRepository,
                           PhotoStorageService photoStorageService,
                           JdbcTemplate jdbcTemplate,
                           EntityManager entityManager) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.photoStorageService = photoStorageService;
        this.jdbcTemplate = jdbcTemplate;
        this.entityManager = entityManager;
    }

    @Transactional(readOnly = true)
    public Page<EmployeeDto> list(String search, Long departmentId, int page, int size,
                                  String sortBy, String direction) {
        if (page < 0 || page > 1_000_000) throw new BadRequestException("Page number must be between 0 and 1000000");
        if (size < 1 || size > 100) throw new BadRequestException("Page size must be between 1 and 100");
        String safeSort = SORT_FIELDS.contains(sortBy) ? sortBy : "employeeId";
        Sort.Direction sortDirection;
        try {
            sortDirection = Sort.Direction.fromString(direction == null ? "asc" : direction);
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Sort direction must be 'asc' or 'desc'");
        }
        String normalizedSearch = search == null ? "" : search.trim();

        if (normalizedSearch.length() > 100) {
            throw new BadRequestException("Search text must be at most 100 characters");
        }
        if (departmentId != null && !departmentRepository.existsById(departmentId)) {
            throw new ResourceNotFoundException("Department not found");
        }
        Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, safeSort));
        return employeeRepository.search(normalizedSearch, departmentId, pageable).map(this::toDto);
    }

    @Transactional(readOnly = true)
    public EmployeeDto getById(String employeeId) {
        return toDto(findEmployee(employeeId));
    }

    @Transactional
    public EmployeeDto create(EmployeeForm form) {
        validateDepartmentId(form.getDepartmentId());
        String email = normalizeEmail(form.getEmail());
        if (employeeRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessConflictException("An employee with this email already exists");
        }

        Department department = lockDepartment(form.getDepartmentId());
        ensureCapacityAvailable(department);

        String newPhotoPath = photoStorageService.store(form.getPhoto());
        try {
            String generatedId = nextEmployeeId();
            Employee employee = new Employee(generatedId, normalize(form.getFirstName()),
                    normalize(form.getLastName()), email, normalize(form.getTitle()),
                    newPhotoPath, department);
            Employee saved = employeeRepository.saveAndFlush(employee);
            return toDto(saved);
        } catch (RuntimeException ex) {
            photoStorageService.delete(newPhotoPath);
            throw ex;
        }
    }

    @Transactional
    public EmployeeDto update(String currentEmployeeId, EmployeeForm form) {
        Employee employee = findEmployee(currentEmployeeId);
        String requestedId = normalizeNullable(form.getEmployeeId());
        if (requestedId == null) throw new BadRequestException("Employee ID is required when updating an employee");
        if (!requestedId.matches("EMP-[0-9]{6,}")) {
            throw new BadRequestException("Employee ID must follow the format EMP-000001");
        }
        if (!requestedId.equals(currentEmployeeId) && employeeRepository.existsById(requestedId)) {
            throw new BusinessConflictException("That employee ID is already in use");
        }

        String email = normalizeEmail(form.getEmail());
        if (employeeRepository.existsByEmailIgnoreCaseAndEmployeeIdNot(email, currentEmployeeId)) {
            throw new BusinessConflictException("Another employee already uses this email address");
        }

        Long oldDepartmentId = employee.getDepartment().getId();
        Department newDepartment;
        if (oldDepartmentId.equals(form.getDepartmentId())) {
            newDepartment = employee.getDepartment();
        } else {
            newDepartment = lockDepartment(form.getDepartmentId());
            ensureCapacityAvailable(newDepartment);
        }

        if (form.isRemovePhoto() && form.getPhoto() != null && !form.getPhoto().isEmpty()) {
            throw new BadRequestException("Choose either a replacement photograph or remove the current photograph, not both");
        }
        String oldPhotoPath = employee.getPhotographPath();
        String newPhotoPath = oldPhotoPath;
        boolean newFileStored = false;
        MultipartFile uploadedPhoto = form.getPhoto();
        boolean photoPartProvided = uploadedPhoto != null
                && uploadedPhoto.getOriginalFilename() != null
                && !uploadedPhoto.getOriginalFilename().isBlank();
        if (photoPartProvided && uploadedPhoto.isEmpty()) {
            throw new BadRequestException("The selected photograph is empty");
        }
        if (photoPartProvided) {
            newPhotoPath = photoStorageService.store(uploadedPhoto);
            newFileStored = true;
        } else if (form.isRemovePhoto()) {
            newPhotoPath = null;
        }

        try {
            employee.updateDetails(normalize(form.getFirstName()), normalize(form.getLastName()),
                    email, normalize(form.getTitle()), newPhotoPath, newDepartment);
            Employee saved = employeeRepository.saveAndFlush(employee);

            if (!requestedId.equals(currentEmployeeId)) {
                // The database key is updated directly because JPA identifiers are immutable once managed.
                int changed = jdbcTemplate.update(
                        "UPDATE employees SET employee_id = ?, updated_at = CURRENT_TIMESTAMP WHERE employee_id = ?",
                        requestedId, currentEmployeeId);
                if (changed != 1) throw new ResourceNotFoundException("Employee no longer exists");
                entityManager.clear();
                saved = employeeRepository.findDetailedById(requestedId)
                        .orElseThrow(() -> new ResourceNotFoundException("Employee not found after update"));
            }

            if (oldPhotoPath != null && !oldPhotoPath.equals(newPhotoPath)) {
                deleteAfterCommit(oldPhotoPath);
            }
            return toDto(saved);
        } catch (RuntimeException ex) {
            if (newFileStored) photoStorageService.delete(newPhotoPath);
            throw ex;
        }
    }

    @Transactional
    public void delete(String employeeId) {
        Employee employee = findEmployee(employeeId);
        String photoPath = employee.getPhotographPath();
        employeeRepository.delete(employee);
        employeeRepository.flush();
        if (photoPath != null) deleteAfterCommit(photoPath);
    }

    private Employee findEmployee(String employeeId) {
        String id = normalizeNullable(employeeId);
        if (id == null) throw new BadRequestException("Employee ID is required");
        return employeeRepository.findDetailedById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Employee with ID '" + id + "' was not found"));
    }

    private Department lockDepartment(Long id) {
        validateDepartmentId(id);
        return departmentRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Selected department does not exist"));
    }

    private void ensureCapacityAvailable(Department department) {
        long currentEmployees = employeeRepository.countByDepartment_Id(department.getId());
        if (currentEmployees >= department.getCapacity()) {
            throw new BusinessConflictException("Department '" + department.getName()
                    + "' is at full capacity (" + department.getCapacity() + " employees)");
        }
    }

    private void validateDepartmentId(Long departmentId) {
        if (departmentId == null || departmentId <= 0) {
            throw new BadRequestException("A valid department must be selected");
        }
    }

    private String nextEmployeeId() {
        // The sequence is authoritative; the existence check also protects against an ID
        // that an administrator may previously have assigned manually.
        for (int attempt = 0; attempt < 100; attempt++) {
            Long next = jdbcTemplate.queryForObject("SELECT nextval('employee_code_seq')", Long.class);
            if (next == null || next < 1) throw new IllegalStateException("Could not generate employee ID");
            String candidate = String.format(Locale.ROOT, "EMP-%06d", next);
            if (!employeeRepository.existsById(candidate)) return candidate;
        }
        throw new IllegalStateException("Could not generate a unique employee ID after multiple attempts");
    }

    private String normalizeEmail(String email) {
        String value = normalizeNullable(email);
        if (value == null) throw new BadRequestException("Email is required");
        return value.toLowerCase(Locale.ROOT);
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ");
    }

    private String normalizeNullable(String value) {
        if (value == null) return null;
        String result = value.trim();
        return result.isEmpty() ? null : result;
    }

    private EmployeeDto toDto(Employee employee) {
        return new EmployeeDto(employee.getEmployeeId(), employee.getFirstName(), employee.getLastName(),
                employee.getFirstName() + " " + employee.getLastName(), employee.getEmail(),
                employee.getTitle(), employee.getPhotographPath(), employee.getDepartment().getId(),
                employee.getDepartment().getName(), employee.getCreatedAt(), employee.getUpdatedAt());
    }

    private void deleteAfterCommit(String path) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { photoStorageService.delete(path); }
            });
        } else {
            photoStorageService.delete(path);
        }
    }
}
