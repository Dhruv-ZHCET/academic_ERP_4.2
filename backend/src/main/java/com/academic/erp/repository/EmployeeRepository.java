package com.academic.erp.repository;

import com.academic.erp.entity.Employee;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, String> {
    long countByDepartment_Id(Long departmentId);
    boolean existsByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCaseAndEmployeeIdNot(String email, String employeeId);

    @Query(value = """
        select e from Employee e join fetch e.department d
        where (:departmentId is null or d.id = :departmentId)
            and (:query = '' or
             lower(e.employeeId) like concat('%', lower(:query), '%') or
             lower(e.firstName) like concat('%', lower(:query), '%') or
             lower(e.lastName) like concat('%', lower(:query), '%') or
             lower(e.email) like concat('%', lower(:query), '%') or
             lower(e.title) like concat('%', lower(:query), '%'))
        """,
        countQuery = """
        select count(e) from Employee e join e.department d
        where (:departmentId is null or d.id = :departmentId)
         and (:query = '' or
              lower(e.employeeId) like concat('%', lower(:query), '%') or
              lower(e.firstName) like concat('%', lower(:query), '%') or
              lower(e.lastName) like concat('%', lower(:query), '%') or
              lower(e.email) like concat('%', lower(:query), '%') or
              lower(e.title) like concat('%', lower(:query), '%'))
        """)
    Page<Employee> search(@Param("query") String query,
                          @Param("departmentId") Long departmentId,
                          Pageable pageable);

    @Query("select e from Employee e join fetch e.department where e.employeeId = :id")
    Optional<Employee> findDetailedById(@Param("id") String id);
}
