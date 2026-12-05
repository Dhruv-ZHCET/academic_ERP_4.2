package com.academic.erp.service;

import com.academic.erp.entity.AppRole;
import com.academic.erp.entity.AppUser;
import com.academic.erp.exception.ForbiddenException;
import com.academic.erp.exception.UnauthorizedException;
import com.academic.erp.repository.AppUserRepository;
import com.academic.erp.security.JwtService;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.jackson2.JacksonFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;

@Service
public class AuthService {
    private final AppUserRepository userRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final String googleClientId;
    private final Set<String> adminEmails;
    private final Set<String> userEmails;

    public AuthService(AppUserRepository userRepository,
                       JwtService jwtService,
                       PasswordEncoder passwordEncoder,
                       @Value("${app.google.client-id:}") String googleClientId,
                       @Value("${app.auth.admin-emails:}") String adminEmails,
                       @Value("${app.auth.user-emails:}") String userEmails) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.googleClientId = googleClientId == null ? "" : googleClientId.trim();
        this.adminEmails = parseEmails(adminEmails);
        this.userEmails = parseEmails(userEmails);
    }

    @Transactional
    public AppUser authenticateGoogle(String credential) {
        if (credential == null || credential.isBlank()) {
            throw new UnauthorizedException("Google credential is missing");
        }
        if (googleClientId.isBlank()) {
            throw new UnauthorizedException("Google login is not configured. Set GOOGLE_CLIENT_ID in the backend environment");
        }

        try {
            GoogleIdTokenVerifier verifier = new GoogleIdTokenVerifier.Builder(
                    new NetHttpTransport(), JacksonFactory.getDefaultInstance())
                    .setAudience(java.util.List.of(googleClientId))
                    .build();
            GoogleIdToken idToken = verifier.verify(credential);
            if (idToken == null) throw new UnauthorizedException("Google credential is invalid or expired");

            GoogleIdToken.Payload payload = idToken.getPayload();
            String email = payload.getEmail();
            if (!Boolean.TRUE.equals(payload.getEmailVerified()) || email == null || email.isBlank()) {
                throw new UnauthorizedException("A verified Google email address is required");
            }
            String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
            AppRole role = roleFor(normalizedEmail);
            if (role == null) {
                throw new ForbiddenException("This Google account is not authorized for the Academic ERP demo");
            }

            String fullName = payload.get("name") instanceof String name && !name.isBlank()
                    ? name.trim() : normalizedEmail;
            String subject = payload.getSubject();
            if (subject == null || subject.isBlank()) {
                throw new UnauthorizedException("Google identity token does not contain a subject");
            }
            // Google subject is the stable identity key; email is used for allow-listing
            // and as a link target for a pre-existing local demo account.
            AppUser user = userRepository.findByGoogleSubject(subject)
                    .or(() -> userRepository.findByEmailIgnoreCase(normalizedEmail))
                    .orElseGet(() -> new AppUser(normalizedEmail, fullName, role, null));
            user.updateIdentity(normalizedEmail, fullName, role, subject);
            return userRepository.save(user);
        } catch (UnauthorizedException | ForbiddenException ex) {
            throw ex;
        } catch (GeneralSecurityException | IOException ex) {
            throw new UnauthorizedException("Google identity could not be verified");
        }
    }

    @Transactional(readOnly = true)
    public AppUser authenticateDevelopmentUser(String email, String password) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            throw new UnauthorizedException("Email and password are required");
        }
        AppUser user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password"));
        if (user.getPasswordHash() == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password");
        }
        return user;
    }

    public String issueToken(AppUser user) {
        return jwtService.generateToken(user);
    }

    public long tokenLifetimeSeconds() {
        return jwtService.getExpirationSeconds();
    }

    private AppRole roleFor(String email) {
        if (adminEmails.contains(email)) return AppRole.ADMIN;
        if (userEmails.contains(email)) return AppRole.USER;
        return null;
    }

    private static Set<String> parseEmails(String value) {
        if (value == null || value.isBlank()) return Set.of();
        return Arrays.stream(value.split(","))
                .map(String::trim).filter(s -> !s.isBlank())
                .map(s -> s.toLowerCase(Locale.ROOT))
                .collect(java.util.stream.Collectors.toUnmodifiableSet());
    }
}
