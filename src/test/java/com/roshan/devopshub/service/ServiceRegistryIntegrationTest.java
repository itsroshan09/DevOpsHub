package com.roshan.devopshub.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.TransactionSystemException;import com.roshan.devopshub.incident.Incident;
import com.roshan.devopshub.incident.IncidentRepository;
import com.roshan.devopshub.incident.IncidentSeverity;
import jakarta.persistence.EntityManager;import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;


@SpringBootTest
@Transactional
class ServiceRegistryIntegrationTest {

    @Autowired
    private ServiceManagementService serviceManagementService;

    @Autowired
    private ServiceRepository serviceRepository;

    @Autowired
    private IncidentRepository incidentRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void shouldPersistServiceAndPopulateTimestamps() {
        String name = "integration-service-" + UUID.randomUUID();

        ServiceResponse created = serviceManagementService.createService(
                new ServiceCreateRequest(name, "Integration test service")
        );

        assertNotNull(created.id());
        assertNotNull(created.createdAt());
        assertNotNull(created.updatedAt());
        assertEquals(name, created.name());

        Service persisted = serviceRepository.findById(created.id())
                .orElseThrow();

        assertEquals(name, persisted.getName());
        assertEquals("Integration test service", persisted.getDescription());
        assertNotNull(persisted.getCreatedAt());
        assertNotNull(persisted.getUpdatedAt());
    }

    @Test
    void shouldRejectDuplicateServiceName() {
        String name = "duplicate-service-" + UUID.randomUUID();
        ServiceCreateRequest request =
                new ServiceCreateRequest(name, "Test service");

        serviceManagementService.createService(request);

        assertThrows(
                DuplicateServiceNameException.class,
                () -> serviceManagementService.createService(request)
        );

        assertEquals(
                1,
                serviceRepository.findAll().stream()
                        .filter(service -> name.equals(service.getName()))
                        .count()
        );
    }


    @Test
    void shouldEnforceUniqueServiceNameAtDatabaseLevel() {
        String name = "unique-constraint-" + UUID.randomUUID();

        serviceRepository.saveAndFlush(
                new Service(name, "Original service")
        );

        DataIntegrityViolationException exception = assertThrows(
                DataIntegrityViolationException.class,
                () -> serviceRepository.saveAndFlush(
                        new Service(name, "Duplicate service")

                )
        );

        Throwable current = exception;

        while (current != null) {
            if (current instanceof
                    org.hibernate.exception.ConstraintViolationException violation) {
                assertEquals(
                        "uq_services_name",
                        violation.getConstraintName()
                );
                return;
            }

            current = current.getCause();
        }

        throw new AssertionError(
                "Expected a Hibernate constraint violation in the exception chain"
        );
    }
    @Test
    void deactivatingServiceShouldPreserveHistoricalIncidentAssociation() {

        String name = "lifecycle-service-" + UUID.randomUUID();

        // Create and persist a service.
        ServiceResponse created = serviceManagementService.createService(
                new ServiceCreateRequest(name, "Lifecycle test service")
        );

        assertTrue(created.active());

        Service service = serviceRepository.findById(created.id())
                .orElseThrow();

        // Create an incident associated with this service.
        Incident incident = new Incident(
                "Payment processing failure",
                "Payments are temporarily unavailable.",
                IncidentSeverity.HIGH
        );

        incident.associateWithService(service);

        Incident savedIncident = incidentRepository.saveAndFlush(incident);
        Long incidentId = savedIncident.getId();

        // Deactivate the service.
        serviceManagementService.deactivateService(created.id());

        entityManager.flush();
        entityManager.clear();

        // Reload the incident and its service from the database.
        Incident reloadedIncident = incidentRepository.findById(incidentId)
                .orElseThrow();

        assertNotNull(reloadedIncident.getService());

        assertEquals(
                created.id(),
                reloadedIncident.getService().getId()
        );

        assertFalse(reloadedIncident.getService().isActive());

        // Reactivate the original service.
        serviceManagementService.reactivateService(created.id());

        entityManager.flush();
        entityManager.clear();

        Service reactivatedService = serviceRepository.findById(created.id())
                .orElseThrow();

        assertTrue(reactivatedService.isActive());

        // Verify that the historical incident relationship still exists.
        Incident finalIncident = incidentRepository.findById(incidentId)
                .orElseThrow();

        assertEquals(
                created.id(),
                finalIncident.getService().getId()
        );
    }
}