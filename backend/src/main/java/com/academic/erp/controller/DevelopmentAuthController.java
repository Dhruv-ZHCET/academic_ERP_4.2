package com.academic.erp.controller;

import com.academic.erp.dto.AuthDtos;
import com.academic.erp.entity.AppUser;
import com.academic.erp.service.AuthService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@Profile("dev")
public class DevelopmentAuthController {
    private final AuthService authService;

    public DevelopmentAuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/dev-login")
    public AuthDtos.AuthResponse developmentLogin(@Valid @RequestBody DevLoginBody body) {
        AppUser user = authService.authenticateDevelopmentUser(body.email(), body.password());
        return new AuthDtos.AuthResponse(authService.issueToken(user), "Bearer",
                authService.tokenLifetimeSeconds(),
                new AuthDtos.UserInfo(user.getEmail(), user.getFullName(), user.getRole()));
    }

    public record DevLoginBody(@NotBlank String email, @NotBlank String password) {}
}
