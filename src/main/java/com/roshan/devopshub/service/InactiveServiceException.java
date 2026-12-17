package com.roshan.devopshub.service;

public class InactiveServiceException extends RuntimeException {

    public InactiveServiceException(Long serviceId) {
        super("Service with ID " + serviceId + " is inactive and cannot be used for new incidents.");
    }
}