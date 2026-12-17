package com.roshan.devopshub.user;

public class InactiveUserException extends RuntimeException {

    public InactiveUserException(Long userId) {
        super(
                "User with ID " + userId
                        + " is inactive and cannot perform new incident operations."
        );
    }
}