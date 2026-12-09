
package com.roshan.devopshub.audit;

import com.roshan.devopshub.incident.Incident;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.mock;

@ExtendWith(MockitoExtension.class)
class ActivityServiceTest {

    @Mock
    private AuditEventRepository auditEventRepository;

    @InjectMocks
    private ActivityService activityService;

    @Test
    void shouldReturnMappedActivityEventsWithPagination() {
        Pageable pageable = PageRequest.of(1, 10);

        Incident incident = mock(Incident.class);
        when(incident.getId()).thenReturn(42L);
        when(incident.getTitle()).thenReturn("Payment API outage");

        Instant createdAt = Instant.parse("2026-12-10T10:00:00Z");

        AuditEvent event = mock(AuditEvent.class);
        when(event.getId()).thenReturn(101L);
        when(event.getIncident()).thenReturn(incident);
        when(event.getAction()).thenReturn("INCIDENT_CREATED");
        when(event.getDetails()).thenReturn("Incident created");
        when(event.getCreatedAt()).thenReturn(createdAt);

        Page<AuditEvent> repositoryPage = new PageImpl<>(
                List.of(event),
                pageable,
                25
        );

        when(auditEventRepository
                .findAllByOrderByCreatedAtDescIdDesc(pageable))
                .thenReturn(repositoryPage);

        Page<ActivityEventResponse> result =
                activityService.getActivity(pageable);

        assertEquals(25, result.getTotalElements());
        assertEquals(3, result.getTotalPages());
        assertEquals(1, result.getNumber());
        assertEquals(10, result.getSize());
        assertEquals(1, result.getContent().size());

        ActivityEventResponse response = result.getContent().getFirst();

        assertEquals(101L, response.id());
        assertEquals(42L, response.incidentId());
        assertEquals("Payment API outage", response.incidentTitle());
        assertEquals("INCIDENT_CREATED", response.type());
        assertEquals("Incident created", response.details());
        assertEquals(createdAt, response.createdAt());

        verify(auditEventRepository)
                .findAllByOrderByCreatedAtDescIdDesc(pageable);
    }

    @Test
    void shouldReturnEmptyPageWhenNoActivityExists() {
        Pageable pageable = PageRequest.of(0, 20);

        when(auditEventRepository
                .findAllByOrderByCreatedAtDescIdDesc(pageable))
                .thenReturn(new PageImpl<>(List.of(), pageable, 0));

        Page<ActivityEventResponse> result =
                activityService.getActivity(pageable);

        assertEquals(0, result.getTotalElements());
        assertEquals(0, result.getTotalPages());
        assertEquals(0, result.getContent().size());

        verify(auditEventRepository)
                .findAllByOrderByCreatedAtDescIdDesc(pageable);
    }
}
