import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { error } from "console";
import { catchError, tap, throwError } from "rxjs";

export interface AuthResponse {
    token: string;
    username: string;
}

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private apiUrl = 'http://192.168.2.68:8080/api/auth';

    constructor(private http: HttpClient) { }

    login(username: string, password: string) {
        return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { username, password })
            .pipe(tap(res => {
                localStorage.setItem('token', res.token);
                localStorage.setItem('username', res.username);
            }),
                catchError(error => {
                    console.error("Login failed", error);
                    return throwError(() => new Error(error.message || 'Login failed'));
                }));
    }

    register(username: string, password: string) {
        return this.http.post(`${this.apiUrl}/register`, { username, password }, { responseType: 'text' })
            .pipe(tap(res => {
                console.log("Registration successful", res);
            }),
                catchError(error => {
                    console.error("Registration failed", error);
                    return throwError(() => new Error(error.message || 'Registration failed'));
                }));
    }

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
    }

    isLoggedIn(): boolean {
        return !!localStorage.getItem('token');
    }

    getToken(): string | null {
        return localStorage.getItem('token');

    }

    getUsername(): string | null {
        return localStorage.getItem('username');
    }
}
