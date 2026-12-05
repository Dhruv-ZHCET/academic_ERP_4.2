package com.academic.erp.service;

import com.academic.erp.dto.DepartmentDto;
import com.academic.erp.entity.Department;
import com.academic.erp.repository.DepartmentRepository;
import com.academic.erp.repository.EmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class DepartmentService {
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;

    public DepartmentService(DepartmentRepository departmentRepository,
                             EmployeeRepository employeeRepository) {
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
    }

    @Transactional(readOnly = true)
    public List<DepartmentDto> getDepartments() {
        return departmentRepository.findAllByOrderByNameAsc().stream().map(this::toDto).toList();
    }

    private DepartmentDto toDto(Department department) {
        long count = employeeRepository.countByDepartment_Id(department.getId());
        int available = Math.max(0, department.getCapacity() - Math.toIntExact(count));
        return new DepartmentDto(department.getId(), department.getName(),
                department.getCapacity(), count, available);
    }
}
