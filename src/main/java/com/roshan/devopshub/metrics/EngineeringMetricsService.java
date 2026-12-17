
package com.roshan.devopshub.metrics;

import com.roshan.devopshub.incident.IncidentRepository;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;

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

        return new EngineeringMetricsResponse(
                days,
                startDate,
                endDate,
                totalCreated,
                severityDistribution
        );
    }
}
