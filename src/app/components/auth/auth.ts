import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  standalone: true,
  selector: 'app-auth',
  imports: [FormsModule],
  templateUrl: './auth.html',
  styleUrl: './auth.scss',
})
export class Auth {

    username = '';
    password = '';
    isLoginMode = true;

  constructor(private auth: AuthService, private router: Router) { }

  toggleMode() {
    this.isLoginMode = !this.isLoginMode;
  }

  onSubmit() {
    if (this.isLoginMode) {
      this.login();
    } else {
      this.register();
    }
  }

  register() {
    this.auth.register(this.username, this.password)
    .subscribe({
      next: () => {
        alert('Registration successful! Please log in.');
        this.toggleMode();
      },
      error: (err) => {
        console.error("Registration failed", err);
        alert(err.message || 'Registration failed');
      }
    });
  }

  login() {
    this.auth.login(this.username, this.password)
    .subscribe({
      next: () => {
        this.router.navigate(['/authorized', 'room']);
      },
      error: (err) => {
        console.error("Login failed", err);
        alert(err.message || 'Login failed');
      }
    })
  }
}
