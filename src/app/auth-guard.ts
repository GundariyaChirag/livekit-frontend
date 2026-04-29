import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import {jwtDecode} from 'jwt-decode';

export const authGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const token = localStorage.getItem('token');
  if (!token) {
    router.navigate(['/login']);
    return false;
  }

  if(checkTokenExpiry(token)) {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    router.navigate(['/login']);
    return false;
  }
  return true;
};


function checkTokenExpiry(token: string): boolean {
  const decoded = jwtDecode<{ exp: number }>(token);
  const currentTime = Math.floor(Date.now() / 1000);
  return decoded.exp < currentTime;
}