
package com.roshan.devopshub.metrics;

import com.roshan.devopshub.incident.IncidentRepository;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.DailyIncidentCount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.ServiceIncidentCount;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.StatusIncidentCount;
import com.roshan.devopshub.incident.IncidentStatus;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.AssignmentSummary;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.AssigneeWorkload;

@Service
@Transactional(readOnly = true)
public class EngineeringMetricsService {

    private final IncidentRepository incidentRepository;

    public EngineeringMetricsService(
            IncidentRepository incidentRepository
    ) {
        this.incidentRepository = incidentRepository;
    }

    public EngineeringMetricsResponse getEngineeringMetrics(int days) {

        if (days != 7 && days != 30 && days != 90) {
            throw new IllegalArgumentException(
                    "Days must be 7, 30, or 90"
            );
        }

        Instant endDate = Instant.now();
        Instant startDate = endDate.minus(days, ChronoUnit.DAYS);

        long totalCreated =
                incidentRepository
                        .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                                startDate,
                                endDate
                        );

        Map<String, Long> severityDistribution =
                new LinkedHashMap<>();

        incidentRepository
                .countIncidentsBySeverityBetween(startDate, endDate)
                .forEach(row ->
                        severityDistribution.put(
                                row[0].toString(),
                                ((Number) row[1]).longValue()
                        )
                );

        List<Object[]> dailyResults =
                incidentRepository.countIncidentsByDayBetween(
                        startDate,
                        endDate
                );

        Map<LocalDate, Long> dailyCounts = new LinkedHashMap<>();

        for (Object[] row : dailyResults) {
            LocalDate date = LocalDate.parse(row[0].toString());
            long count = ((Number) row[1]).longValue();

            dailyCounts.put(date, count);
        }

        LocalDate firstDate =
                startDate.atZone(ZoneOffset.UTC).toLocalDate();

        LocalDate lastDate =
                endDate.minusNanos(1)
                        .atZone(ZoneOffset.UTC)
                        .toLocalDate();

        List<DailyIncidentCount> incidentTrends =
                new ArrayList<>();

        for (LocalDate date = firstDate;
             !date.isAfter(lastDate);
             date = date.plusDays(1)) {

            incidentTrends.add(
                    new DailyIncidentCount(
                            date,
                            dailyCounts.getOrDefault(date, 0L)
                    )
            );
        }
        List<ServiceIncidentCount> serviceDistribution =
                incidentRepository.countIncidentsByServiceBetween(
                                startDate,
                                endDate
                        )
                        .stream()
                        .map(row -> new ServiceIncidentCount(
                                row[0].toString(),
                                ((Number) row[1]).longValue()
                        ))
                        .toList();


        Map<String, Long> statusCounts = new LinkedHashMap<>();

        incidentRepository
                .countIncidentsByStatusBetween(startDate, endDate)
                .forEach(row ->
                        statusCounts.put(
                                row[0].toString(),
                                ((Number) row[1]).longValue()
                        )
                );

        List<StatusIncidentCount> statusDistribution =
                java.util.Arrays.stream(IncidentStatus.values())
                        .map(status -> new StatusIncidentCount(
                                status.name(),
                                statusCounts.getOrDefault(status.name(), 0L)
                        ))
                        .toList();

        long assignedCount = 0;
        long unassignedCount = 0;

        List<AssigneeWorkload> assigneeWorkload = new ArrayList<>();

        List<Object[]> assignmentResults =
                incidentRepository.countIncidentsByAssigneeBetween(
                        startDate,
                        endDate
                );

        for (Object[] row : assignmentResults) {

            Long assigneeId = (Long) row[0];
            String assigneeName = (String) row[1];
            long incidentCount = ((Number) row[2]).longValue();

            if (assigneeId == null) {
                unassignedCount += incidentCount;
            } else {
                assignedCount += incidentCount;

                assigneeWorkload.add(
                        new AssigneeWorkload(
                                assigneeId,
                                assigneeName,
                                incidentCount
                        )
                );
            }
        }

        AssignmentSummary assignmentSummary =
                new AssignmentSummary(assignedCount, unassignedCount);


        return new EngineeringMetricsResponse(
                days,
                startDate,
                endDate,
                totalCreated,
                severityDistribution,
                incidentTrends,
                serviceDistribution,
                statusDistribution,
                assignmentSummary,
                assigneeWorkload
        );

    }


}
