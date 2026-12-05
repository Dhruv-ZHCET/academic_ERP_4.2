package com.academic.erp.dto;

import java.time.Instant;

public record EmployeeDto(
        String employeeId,
        String firstName,
        String lastName,
        String fullName,
        String email,
        String title,
        String photographPath,
        Long departmentId,
        String departmentName,
        Instant createdAt,
        Instant updatedAt
) {}
