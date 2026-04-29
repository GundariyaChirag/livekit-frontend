import { Routes } from '@angular/router';
import { VideoConference } from './components/video-conference/video-conference';
import { Auth } from './components/auth/auth';
import { authGuard } from './auth-guard';

// app.routes.ts
export const routes: Routes = [
  // 1. This MUST be outside 'authorized'
  { path: 'login', component: Auth }, 

  {
    path: 'authorized',
    canActivate: [authGuard], // Guard only starts here
    children: [
      { path: 'room', component: VideoConference },
      { path: '', redirectTo: 'room', pathMatch: 'full' }
    ]
  },

  // 2. Default landing
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  
  // 3. Catch-all
  // { path: '**', redirectTo: 'login' }
];