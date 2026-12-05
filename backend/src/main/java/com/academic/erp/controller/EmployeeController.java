package com.academic.erp.controller;

import com.academic.erp.dto.EmployeeDto;
import com.academic.erp.dto.EmployeeForm;
import com.academic.erp.service.EmployeeService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/employees")
public class EmployeeController {
    private final EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

    @GetMapping
    public Page<EmployeeDto> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "employeeId") String sortBy,
            @RequestParam(defaultValue = "asc") String direction) {
        return employeeService.list(search, departmentId, page, size, sortBy, direction);
    }

    @GetMapping("/{employeeId}")
    public EmployeeDto getById(@PathVariable String employeeId) {
        return employeeService.getById(employeeId);
    }

    @PostMapping(consumes = "multipart/form-data")
    public ResponseEntity<EmployeeDto> create(@Valid @ModelAttribute EmployeeForm form) {
        EmployeeDto created = employeeService.create(form);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping(value = "/{employeeId}", consumes = "multipart/form-data")
    public EmployeeDto update(@PathVariable String employeeId,
                              @Valid @ModelAttribute EmployeeForm form) {
        return employeeService.update(employeeId, form);
    }

    @DeleteMapping("/{employeeId}")
    public ResponseEntity<Void> delete(@PathVariable String employeeId) {
        employeeService.delete(employeeId);
        return ResponseEntity.noContent().build();
    }
}
