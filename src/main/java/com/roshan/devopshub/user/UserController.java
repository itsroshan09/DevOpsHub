package com.roshan.devopshub.user;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createUser(
            @Valid @RequestBody UserCreateRequest request
    ) {
        return userService.createUser(request);
    }

    @GetMapping("/me")
    public UserResponse getCurrentUser(Authentication authentication) {
        Long userId = Long.valueOf(authentication.getName());

        return userService.getUserById(userId);
    }

    @GetMapping("/assignable")
    public List<UserResponse> getAssignableUsers() {
        return userService.getAssignableUsers();
    }

    @GetMapping
    public List<UserResponse> getAllUsers() {
        return userService.getAllUsers();
    }

    @DeleteMapping("/{id}")
    public UserResponse deactivateUser(
            @PathVariable Long id,
            Authentication authentication
    ) {
        Long actorId = Long.valueOf(authentication.getName());

        return userService.deactivateUser(id, actorId);
    }

    @PostMapping("/{id}/reactivate")
    public UserResponse reactivateUser(
            @PathVariable Long id
    ) {
        return userService.reactivateUser(id);
    }


}