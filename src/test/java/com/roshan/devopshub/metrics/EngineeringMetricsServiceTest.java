
package com.roshan.devopshub.metrics;

import com.roshan.devopshub.incident.IncidentRepository;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse;
import com.roshan.devopshub.metrics.dto.EngineeringMetricsResponse.DailyIncidentCount;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EngineeringMetricsServiceTest {

    @Mock
    private IncidentRepository incidentRepository;

    @InjectMocks
    private EngineeringMetricsService metricsService;

    @Test
    void shouldReturnEngineeringMetricsForThirtyDays() {

        when(incidentRepository
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class)))
                .thenReturn(40L);

        when(incidentRepository.countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(
                        new Object[]{"HIGH", 32L},
                        new Object[]{"LOW", 8L}
                ));

        when(incidentRepository.countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(
                        new Object[]{"2026-12-16", 25L},
                        new Object[]{"2026-12-17", 15L}
                ));

        EngineeringMetricsResponse response =
                metricsService.getEngineeringMetrics(30);

        assertEquals(30, response.days());
        assertEquals(40L, response.totalIncidentsCreated());

        assertEquals(32L, response.severityDistribution().get("HIGH"));
        assertEquals(8L, response.severityDistribution().get("LOW"));

        assertEquals(40L,
                response.severityDistribution()
                        .values()
                        .stream()
                        .mapToLong(Long::longValue)
                        .sum());

        long expectedCalendarDays = Duration.between(
                response.startDate().atZone(ZoneOffset.UTC).toLocalDate().atStartOfDay(),
                response.endDate().minusNanos(1)
                        .atZone(ZoneOffset.UTC).toLocalDate().atStartOfDay()
        ).toDays() + 1;

        assertEquals(expectedCalendarDays, response.incidentTrends().size());

        assertEquals(40L,
                response.incidentTrends()
                        .stream()
                        .mapToLong(DailyIncidentCount::incidentCount)
                        .sum());

        assertTrue(response.startDate().isBefore(response.endDate()));

        verify(incidentRepository)
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class));

        verify(incidentRepository).countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class));

        verify(incidentRepository).countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class));
    }

    @Test
    void shouldUseRequestedDateRange() {

        when(incidentRepository
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class)))
                .thenReturn(0L);

        when(incidentRepository.countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        when(incidentRepository.countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        EngineeringMetricsResponse response =
                metricsService.getEngineeringMetrics(7);

        assertEquals(
                Duration.ofDays(7).toSeconds(),
                Duration.between(
                        response.startDate(),
                        response.endDate()
                ).toSeconds()
        );
    }

    @Test
    void shouldRejectUnsupportedDateRange() {

        assertThrows(
                IllegalArgumentException.class,
                () -> metricsService.getEngineeringMetrics(15)
        );

        verifyNoInteractions(incidentRepository);
    }

    @Test
    void shouldFillMissingDatesWithZeroIncidents() {

        when(incidentRepository
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class)))
                .thenReturn(5L);

        when(incidentRepository.countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        when(incidentRepository.countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(
                        new Object[]{"2026-12-16", 3L},
                        new Object[]{"2026-12-17", 2L}
                ));

        EngineeringMetricsResponse response =
                metricsService.getEngineeringMetrics(7);

        assertEquals(
                response.startDate().atZone(ZoneOffset.UTC).toLocalDate(),
                response.incidentTrends().get(0).date()
        );

        assertEquals(
                response.endDate().minusNanos(1)
                        .atZone(ZoneOffset.UTC).toLocalDate(),
                response.incidentTrends()
                        .get(response.incidentTrends().size() - 1).date()
        );

        for (DailyIncidentCount dailyCount : response.incidentTrends()) {
            if (!dailyCount.date().equals(LocalDate.parse("2026-12-16"))
                    && !dailyCount.date().equals(LocalDate.parse("2026-12-17"))) {
                assertEquals(0L, dailyCount.incidentCount());
            }
        }
    }

    @Test
    void shouldReturnZeroForEveryDateWhenNoIncidentsExist() {

        when(incidentRepository
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class)))
                .thenReturn(0L);

        when(incidentRepository.countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        when(incidentRepository.countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        EngineeringMetricsResponse response =
                metricsService.getEngineeringMetrics(7);

        assertEquals(
                response.startDate().atZone(ZoneOffset.UTC).toLocalDate(),
                response.incidentTrends().get(0).date()
        );

        assertEquals(
                response.endDate().minusNanos(1)
                        .atZone(ZoneOffset.UTC).toLocalDate(),
                response.incidentTrends()
                        .get(response.incidentTrends().size() - 1).date()
        );

        assertTrue(response.incidentTrends()
                .stream()
                .allMatch(day -> day.incidentCount() == 0));

        assertEquals(0L, response.totalIncidentsCreated());
    }

    @Test
    void shouldReturnDailyCountsInChronologicalOrder() {

        when(incidentRepository
                .countByCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                        any(Instant.class), any(Instant.class)))
                .thenReturn(5L);

        when(incidentRepository.countIncidentsBySeverityBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of());

        when(incidentRepository.countIncidentsByDayBetween(
                any(Instant.class), any(Instant.class)))
                .thenReturn(List.of(
                        new Object[]{"2026-12-16", 3L},
                        new Object[]{"2026-12-17", 2L}
                ));

        EngineeringMetricsResponse response =
                metricsService.getEngineeringMetrics(7);

        List<LocalDate> dates = response.incidentTrends()
                .stream()
                .map(DailyIncidentCount::date)
                .toList();

        assertEquals(dates.stream().sorted().toList(), dates);
    }
}
