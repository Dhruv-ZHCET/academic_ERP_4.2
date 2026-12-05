package com.academic.erp.dto;

import com.academic.erp.entity.AppRole;

public final class AuthDtos {
    private AuthDtos() {}

    public record GoogleLoginRequest(String credential) {}
    public record DevLoginRequest(String email, String password) {}
    public record AuthResponse(String accessToken, String tokenType, long expiresInSeconds,
                               UserInfo user) {}
    public record UserInfo(String email, String fullName, AppRole role) {}
}
