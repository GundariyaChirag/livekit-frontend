import { HttpInterceptorFn, HttpRequest } from "@angular/common/http";
import { inject } from "@angular/core";
import { Router } from "@angular/router";
import { catchError, throwError } from "rxjs";

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<any>, next) => {

    const router = inject(Router);
    const token = localStorage.getItem('token');
    let request = req;
    if (token) {
        request = req.clone({
            setHeaders: {
                Authorization: `Bearer ${token}`
            }
        });
    }

    return next(request).pipe(
        catchError(err => {
            if (err.status === 401) {
                // Handle unauthorized error, e.g., redirect to login
                localStorage.removeItem('token');
                localStorage.removeItem('username');
                router.navigate(['/login']);
            } else if (err.status === 403) {
                // Handle forbidden error, e.g., show an error message
                alert('You do not have permission to perform this action.');
            }
            return throwError(() => err);
        })
    );
};