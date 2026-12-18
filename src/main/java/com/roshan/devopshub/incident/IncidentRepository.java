package com.roshan.devopshub.incident;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface IncidentRepository extends JpaRepository<Incident, Long> {



    @EntityGraph(attributePaths = {"assignee", "service"})
    @Query("SELECT i FROM Incident i WHERE i.id = :id")
    Optional<Incident> findWithAssigneeById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"assignee", "service"})
    @Query("""
    SELECT i FROM Incident i
    WHERE (:status IS NULL OR i.status = :status)
      AND (:severity IS NULL OR i.severity = :severity)
      AND (
          :search = ''
          OR LOWER(i.title) LIKE LOWER(CONCAT('%', :search, '%'))
          OR LOWER(i.description) LIKE LOWER(CONCAT('%', :search, '%'))
      )
    """)
    Page<Incident> findByFilters(
            @Param("status") IncidentStatus status,
            @Param("severity") IncidentSeverity severity,
            @Param("search") String search,
            Pageable pageable
    );

    @Query("""
        SELECT i.status, COUNT(i)
        FROM Incident i
        GROUP BY i.status
        """)
    List<Object[]> countIncidentsByStatus();

    @Query("""
        SELECT i.severity, COUNT(i)
        FROM Incident i
        GROUP BY i.severity
        """)
    List<Object[]> countIncidentsBySeverity();


    long countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            java.time.Instant start,
            java.time.Instant end
    );



    @Query("""
        SELECT i.status, COUNT(i)
        FROM Incident i
        WHERE i.createdAt >= :start
          AND i.createdAt < :end
        GROUP BY i.status
        """)
    List<Object[]> countIncidentsByStatusBetween(
            @Param("start") java.time.Instant start,
            @Param("end") java.time.Instant end
    );


    @Query("""
    SELECT i.severity, COUNT(i)
    FROM Incident i
    WHERE i.createdAt >= :start
      AND i.createdAt < :end
    GROUP BY i.severity
    """)
    List<Object[]> countIncidentsBySeverityBetween(
            @Param("start") java.time.Instant start,
            @Param("end") java.time.Instant end
    );

    @Query(value = """
        SELECT
            (created_at AT TIME ZONE 'UTC')::date AS incident_date,
            COUNT(*) AS incident_count
        FROM incidents
        WHERE created_at >= :start
          AND created_at < :end
        GROUP BY (created_at AT TIME ZONE 'UTC')::date
        ORDER BY incident_date
        """, nativeQuery = true)
    List<Object[]> countIncidentsByDayBetween(
            @Param("start") java.time.Instant start,
            @Param("end") java.time.Instant end
    );


    @Query("""
    SELECT
        COALESCE(s.name, 'Unassigned'),
        COUNT(i)
    FROM Incident i
    LEFT JOIN i.service s
    WHERE i.createdAt >= :start
      AND i.createdAt < :end
    GROUP BY s.id, s.name
    ORDER BY COUNT(i) DESC
    """)
    List<Object[]> countIncidentsByServiceBetween(
            @Param("start") java.time.Instant start,
            @Param("end") java.time.Instant end
    );
    @Query("""
    SELECT
        u.id,
        u.displayName,
        COUNT(i)
    FROM Incident i
    LEFT JOIN i.assignee u
    WHERE i.createdAt >= :start
      AND i.createdAt < :end
    GROUP BY u.id, u.displayName
    ORDER BY COUNT(i) DESC
    """)
    List<Object[]> countIncidentsByAssigneeBetween(
            @Param("start") java.time.Instant start,
            @Param("end") java.time.Instant end
    );
}