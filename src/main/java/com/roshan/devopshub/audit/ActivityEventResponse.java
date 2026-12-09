package com.roshan.devopshub.audit;

import java.time.Instant;

public record ActivityEventResponse(
        Long id,
        Long incidentId,
        String incidentTitle,
        String type,
        String details,
        Instant createdAt
) {
    public static ActivityEventResponse from(AuditEvent event) {
        return new ActivityEventResponse(
                event.getId(),
                event.getIncident().getId(),
                event.getIncident().getTitle(),
                event.getAction(),
                event.getDetails(),
                event.getCreatedAt()
        );
    }
}