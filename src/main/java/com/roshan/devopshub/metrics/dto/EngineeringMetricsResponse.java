
package com.roshan.devopshub.metrics.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record EngineeringMetricsResponse(
        int days,
        Instant startDate,
        Instant endDate,
        long totalIncidentsCreated,
        Map<String, Long> severityDistribution,
        List<DailyIncidentCount> incidentTrends,
        List<ServiceIncidentCount> serviceDistribution,
        List<StatusIncidentCount> statusDistribution,
        AssignmentSummary assignmentSummary,
        List<AssigneeWorkload> assigneeWorkload
) {
    public record DailyIncidentCount(
            LocalDate date,
            long incidentCount
    ) {}

    public record ServiceIncidentCount(
            String serviceName,
            long incidentCount
    ) {}
    public record StatusIncidentCount(
            String status,
            long incidentCount
    ) {}

    public record AssignmentSummary(
            long assigned,
            long unassigned
    ) {}

    public record AssigneeWorkload(
            Long assigneeId,
            String assigneeName,
            long incidentCount
    ) {}
}
