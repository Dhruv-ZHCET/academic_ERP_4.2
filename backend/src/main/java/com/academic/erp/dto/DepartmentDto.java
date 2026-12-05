package com.academic.erp.dto;

public record DepartmentDto(
        Long id,
        String name,
        int capacity,
        long employeeCount,
        int availableSlots
) {}
