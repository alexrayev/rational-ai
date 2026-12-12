package com.rationalai.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication(scanBasePackages = "com.rationalai")
public class RationalAiApplication {
    public static void main(String[] args) {
        SpringApplication.run(RationalAiApplication.class, args);
    }
}
