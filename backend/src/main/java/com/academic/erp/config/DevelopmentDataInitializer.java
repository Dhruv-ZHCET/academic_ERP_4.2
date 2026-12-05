package com.academic.erp.config;

import com.academic.erp.entity.AppRole;
import com.academic.erp.entity.AppUser;
import com.academic.erp.repository.AppUserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@Profile("dev")
public class DevelopmentDataInitializer {
    @Bean
    CommandLineRunner seedDevelopmentAccounts(AppUserRepository repository, PasswordEncoder encoder) {
        return args -> {
            if (repository.findByEmailIgnoreCase("admin@university.edu").isEmpty()) {
                repository.save(new AppUser("admin@university.edu", "ERP Administrator",
                        AppRole.ADMIN, encoder.encode("Admin@12345")));
            }
            if (repository.findByEmailIgnoreCase("user@university.edu").isEmpty()) {
                repository.save(new AppUser("user@university.edu", "ERP Normal User",
                        AppRole.USER, encoder.encode("User@12345")));
            }
        };
    }
}
