package com.roshan.devopshub.audit;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditEventRepository
        extends JpaRepository<AuditEvent, Long> {

    List<AuditEvent> findByIncidentIdOrderByCreatedAtAscIdAsc(
            Long incidentId
    );

    @EntityGraph(attributePaths = "incident")
    Page<AuditEvent> findAllByOrderByCreatedAtDescIdDesc(
            Pageable pageable
    );
}