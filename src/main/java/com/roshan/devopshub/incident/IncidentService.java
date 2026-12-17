
package com.roshan.devopshub.incident;

import com.roshan.devopshub.audit.AuditEvent;
import com.roshan.devopshub.audit.AuditEventRepository;
import com.roshan.devopshub.service.InactiveServiceException;
import com.roshan.devopshub.service.Service;
import com.roshan.devopshub.service.ServiceNotFoundException;
import com.roshan.devopshub.service.ServiceRepository;
import com.roshan.devopshub.user.User;
import com.roshan.devopshub.user.UserNotFoundException;
import com.roshan.devopshub.user.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;import com.roshan.devopshub.user.InactiveUserException;

@org.springframework.stereotype.Service
public class IncidentService {

    private final IncidentRepository incidentRepository;
    private final IncidentUpdateRepository incidentUpdateRepository;
    private final AuditEventRepository auditEventRepository;
    private final UserRepository userRepository;
    private final ServiceRepository serviceRepository;

    public IncidentService(
            IncidentRepository incidentRepository,
            IncidentUpdateRepository incidentUpdateRepository,
            AuditEventRepository auditEventRepository,
            UserRepository userRepository,
            ServiceRepository serviceRepository
    ) {
        this.incidentRepository = incidentRepository;
        this.incidentUpdateRepository = incidentUpdateRepository;
        this.auditEventRepository = auditEventRepository;
        this.userRepository = userRepository;
        this.serviceRepository = serviceRepository;
    }

    @Transactional
    public Incident createIncident(
            Long actorId,
            String title,
            String description,
            IncidentSeverity severity,
            Long serviceId
    ) {
        User actor = findUser(actorId);

        Incident incident = new Incident(title, description, severity);

        if (serviceId != null) {
            Service service = serviceRepository.findById(serviceId)
                    .orElseThrow(
                            () -> new ServiceNotFoundException(serviceId)
                    );

            if (!service.isActive()) {
                throw new InactiveServiceException(serviceId);
            }

            incident.associateWithService(service);
        }

        Incident savedIncident = incidentRepository.save(incident);

        AuditEvent auditEvent = new AuditEvent(
                savedIncident,
                actor,
                "INCIDENT_CREATED",
                "Incident created"
        );

        auditEventRepository.save(auditEvent);

        return savedIncident;
    }

    @Transactional(readOnly = true)
    public Incident getIncidentById(Long id) {
        return incidentRepository.findWithAssigneeById(id)
                .orElseThrow(() -> new IncidentNotFoundException(id));
    }

    @Transactional(readOnly = true)
    public Page<Incident> getIncidents(
            IncidentStatus status,
            IncidentSeverity severity,
            Pageable pageable
    ) {
        return getIncidents(status, severity, null, pageable);
    }

    @Transactional(readOnly = true)
    public Page<Incident> getIncidents(Pageable pageable) {
        return incidentRepository.findAll(pageable);
    }

    @Transactional(readOnly = true)
    public Page<Incident> getIncidents(
            IncidentStatus status,
            IncidentSeverity severity,
            String search,
            Pageable pageable
    ) {
        String normalizedSearch = search == null ? "" : search.trim();

        return incidentRepository.findByFilters(
                status,
                severity,
                normalizedSearch,
                pageable
        );
    }

    @Transactional
    public Incident transitionStatus(
            Long id,
            IncidentStatus newStatus,
            Long actorId
    ) {
        Incident incident = incidentRepository.findWithAssigneeById(id)
                .orElseThrow(() -> new IncidentNotFoundException(id));

        IncidentStatus currentStatus = incident.getStatus();

        boolean isValidTransition =
                (currentStatus == IncidentStatus.OPEN
                        && newStatus == IncidentStatus.IN_PROGRESS)
                        || (currentStatus == IncidentStatus.IN_PROGRESS
                        && newStatus == IncidentStatus.RESOLVED)
                        || (currentStatus == IncidentStatus.RESOLVED
                        && newStatus == IncidentStatus.IN_PROGRESS);

        if (!isValidTransition) {
            throw new IllegalArgumentException(
                    "Invalid status transition from "
                            + currentStatus + " to " + newStatus
            );
        }

        User actor = findUser(actorId);

        incident.transitionTo(newStatus);
        Incident savedIncident = incidentRepository.save(incident);

        AuditEvent auditEvent = new AuditEvent(
                savedIncident,
                actor,
                "STATUS_CHANGED",
                currentStatus + " -> " + newStatus
        );

        auditEventRepository.save(auditEvent);

        return savedIncident;
    }

    @Transactional
    public Incident changeSeverity(
            Long incidentId,
            IncidentSeverity newSeverity,
            Long actorId
    ) {
        Incident incident = incidentRepository.findWithAssigneeById(incidentId)
                .orElseThrow(
                        () -> new IncidentNotFoundException(incidentId)
                );

        User actor = findUser(actorId);
        IncidentSeverity previousSeverity = incident.getSeverity();

        incident.changeSeverity(newSeverity);
        Incident savedIncident = incidentRepository.save(incident);

        AuditEvent auditEvent = new AuditEvent(
                savedIncident,
                actor,
                "SEVERITY_CHANGED",
                previousSeverity + " -> " + newSeverity
        );

        auditEventRepository.save(auditEvent);

        return savedIncident;
    }

    @Transactional
    public IncidentUpdate addUpdate(
            Long incidentId,
            String message,
            Long actorId
    ) {
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(
                        () -> new IncidentNotFoundException(incidentId)
                );

        User actor = findUser(actorId);

        IncidentUpdate update = new IncidentUpdate(incident, message);
        IncidentUpdate savedUpdate = incidentUpdateRepository.save(update);

        AuditEvent auditEvent = new AuditEvent(
                incident,
                actor,
                "INVESTIGATION_UPDATE",
                savedUpdate.getMessage()
        );

        auditEventRepository.save(auditEvent);

        return savedUpdate;
    }

    @Transactional(readOnly = true)
    public List<IncidentUpdate> getIncidentUpdates(Long incidentId) {
        incidentRepository.findById(incidentId)
                .orElseThrow(
                        () -> new IncidentNotFoundException(incidentId)
                );

        return incidentUpdateRepository
                .findByIncidentIdOrderByCreatedAtAsc(incidentId);
    }

    @Transactional(readOnly = true)
    public List<IncidentHistoryItemResponse> getIncidentHistory(
            Long incidentId
    ) {
        incidentRepository.findById(incidentId)
                .orElseThrow(
                        () -> new IncidentNotFoundException(incidentId)
                );

        List<IncidentHistoryItemResponse> history = new ArrayList<>();

        // Add investigation updates from the IncidentUpdate table.
        incidentUpdateRepository
                .findByIncidentIdOrderByCreatedAtAsc(incidentId)
                .forEach(update -> history.add(
                        new IncidentHistoryItemResponse(
                                "INVESTIGATION_UPDATE",
                                update.getMessage(),
                                update.getCreatedAt()
                        )
                ));

        // Avoid duplicating investigation updates already added above.
        auditEventRepository
                .findByIncidentIdOrderByCreatedAtAscIdAsc(incidentId)
                .stream()
                .filter(event ->
                        !"INVESTIGATION_UPDATE".equals(event.getAction())
                )
                .forEach(event -> history.add(
                        new IncidentHistoryItemResponse(
                                event.getAction(),
                                event.getDetails(),
                                event.getCreatedAt()
                        )
                ));

        // Sort all history entries chronologically.
        history.sort(
                Comparator.comparing(
                                IncidentHistoryItemResponse::createdAt
                        )
                        .thenComparing(
                                IncidentHistoryItemResponse::type
                        )
        );

        return history;
    }

    @Transactional
    public Incident assignIncident(
            Long incidentId,
            Long userId,
            Long actorId
    ) {
        Incident incident = incidentRepository.findWithAssigneeById(incidentId)
                .orElseThrow(
                        () -> new IncidentNotFoundException(incidentId)
                );

        User newAssignee = findUser(userId);
        User actor = findUser(actorId);

        User previousAssignee = incident.getAssignee();

        String previousAssigneeName = previousAssignee == null
                ? "Unassigned"
                : previousAssignee.getEmail();

        incident.assignTo(newAssignee);
        Incident savedIncident = incidentRepository.save(incident);

        AuditEvent auditEvent = new AuditEvent(
                savedIncident,
                actor,
                "INCIDENT_ASSIGNED",
                previousAssigneeName + " -> " + newAssignee.getEmail()
        );

        auditEventRepository.save(auditEvent);

        return savedIncident;
    }

    private User findUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(
                        () -> new UserNotFoundException(userId)
                );

        if (!user.isActive()) {
            throw new InactiveUserException(userId);
        }

        return user;
    }
}
