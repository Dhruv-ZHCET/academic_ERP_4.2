package com.academic.erp.controller;

import com.academic.erp.dto.AuthDtos;
import com.academic.erp.entity.AppUser;
import com.academic.erp.exception.ResourceNotFoundException;
import com.academic.erp.repository.AppUserRepository;
import com.academic.erp.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final AppUserRepository userRepository;

    public AuthController(AuthService authService, AppUserRepository userRepository) {
        this.authService = authService;
        this.userRepository = userRepository;
    }

    @PostMapping("/google")
    public AuthDtos.AuthResponse google(@Valid @RequestBody GoogleLoginBody body) {
        AppUser user = authService.authenticateGoogle(body.credential());
        return responseFor(user);
    }

    @GetMapping("/me")
    public AuthDtos.UserInfo me(Authentication authentication) {
        AppUser user = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated account was not found"));
        return new AuthDtos.UserInfo(user.getEmail(), user.getFullName(), user.getRole());
    }

    private AuthDtos.AuthResponse responseFor(AppUser user) {
        return new AuthDtos.AuthResponse(authService.issueToken(user), "Bearer",
                authService.tokenLifetimeSeconds(),
                new AuthDtos.UserInfo(user.getEmail(), user.getFullName(), user.getRole()));
    }

    public record GoogleLoginBody(@NotBlank String credential) {}
}
