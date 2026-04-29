import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, ElementRef, ViewChild, OnDestroy, ChangeDetectorRef, Output, EventEmitter, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ParticipantEvent, RemoteParticipant, RemoteTrack, Room, RoomEvent, Track } from 'livekit-client';
import { lastValueFrom } from 'rxjs';

interface TokenResponse {
  token: string;
}

@Component({
  selector: 'app-video-conference',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './video-conference.html',
  styleUrl: './video-conference.scss',
  encapsulation: ViewEncapsulation.None
})
export class VideoConference implements OnInit, OnDestroy {
  @ViewChild('videoContainer', { static: false }) videoContainer!: ElementRef;

  token: string = '';
  room = new Room();
  roomName: string = 'main-room';
  participantName: string = '';
  isMicEnabled = true;
  isCameraEnabled = true;
  isScreenSharing = false;
  chatMessages: { sender: string; text: string }[] = [];
  newMessage: string = '';
  isChatOpen = false;
  availableRooms: any[] = [];
  callHistory: any[] = [];
  isLoading = false;
  selectedHistoryRoom: any = null;
  historyMessages: { sender: string; content: string; timeStamp: string }[] = []; currentView: 'dashboard' | 'meeting' | 'history' | 'lobby' = 'dashboard';
  @Output() roomCreated = new EventEmitter<any>();
  constructor(private cdr: ChangeDetectorRef, private http: HttpClient) { }

  ngOnInit(): void {
    this.refreshDashboard();
  }

  refreshDashboard(): void {
    // Implementation for refreshing the dashboard
    this.http.get<any[]>('http://192.168.2.68:8080/api/rooms').subscribe(rooms => {
      this.availableRooms = rooms;
      this.cdr.detectChanges();
    });
  }

  loadHistory() {
    this.currentView = 'history';
    this.isLoading = true;
    this.http.get<any[]>('http://192.168.2.68:8080/api/rooms/history').subscribe(history => {
      this.callHistory = history;
      this.isLoading = false;
      this.cdr.detectChanges();
    });
  }

  viewHistoryDetail(room: any) {
    this.selectedHistoryRoom = room;

    // Fetch messages from your new Spring Boot endpoint
    this.http.get<any[]>(`http://192.168.2.68:8080/api/rooms/${room.id}/messages`)
      .subscribe({
        next: (messages) => {
          this.historyMessages = messages;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error("History not found", err);
          this.historyMessages = [];
        }
      });
  }

  async startMeeting(selectedRoomName?: string) {
    if (selectedRoomName) this.roomName = selectedRoomName;

    // Optional: Create room in DB first if it doesn't exist
    // await lastValueFrom(this.http.post('...', { name: this.roomName }));

    this.currentView = 'lobby';
    this.cdr.detectChanges();
    // await this.joinRoom();
  }
  onCreateRoom() {
    if (!this.roomName.trim()) {
      alert('Please enter a room name');
      return;
    }

    this.isLoading = true;
    const apiUrl = 'http://localhost:8080/api/rooms/create';

    // Note: Since your Spring Boot API takes @RequestBody String name, 
    // we send the string directly. If it expects a JSON object, use { roomName: this.roomName }
    this.http.post(apiUrl, this.roomName).subscribe({
      next: (response) => {
        console.log('Room created successfully:', response);
        this.roomCreated.emit(response);
        this.isLoading = false;
        this.roomName = ''; // Clear input
      },
      error: (err) => {
        console.error('Error creating room:', err);
        alert('Failed to create room. Is the backend running?');
        this.isLoading = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.room.disconnect();
  }

  async toggleMicrophone(): Promise<void> {
    this.isMicEnabled = !this.isMicEnabled;
    await this.room.localParticipant.setMicrophoneEnabled(this.isMicEnabled);
    this.cdr.detectChanges();
  }

  async toggleCamera(): Promise<void> {
    this.isCameraEnabled = !this.isCameraEnabled;
    await this.room.localParticipant.setCameraEnabled(this.isCameraEnabled);
    this.cdr.detectChanges();
  }

  async toggleScreenShare(): Promise<void> {
    if (!this.room || this.room.state !== 'connected') return;

    try {
      if (!this.isScreenSharing) {
        await this.room.localParticipant.setScreenShareEnabled(true);
        this.isScreenSharing = true;

        const pub = this.room.localParticipant.getTrackPublication(Track.Source.ScreenShare);
        if (pub?.track) {
          pub.track.on('ended', () => {
            this.isScreenSharing = false;
            this.cdr.detectChanges();
          });
        }
      } else {
        await this.room.localParticipant.setScreenShareEnabled(false);
        this.isScreenSharing = false;
      }
    } catch (e) {
      console.warn('Screen share cancelled:', e);
      this.isScreenSharing = false;
    } finally {
      this.cdr.detectChanges();
    }
  }

  async leaveRoom(): Promise<void> {
    await this.room.disconnect();
    this.currentView = 'dashboard';
    this.refreshDashboard();
    this.cdr.detectChanges();
  }

  private attachTrack(track: RemoteTrack | Track, participant: any): void { // Added participant param
    if (!this.videoContainer) return;
    if (document.getElementById(`track-${track.sid}`)) return;

    const element = track.attach();
    element.setAttribute('id', `track-${track.sid}`);

    // No longer need getParticipantByTrack helper
    const isLocalTrack = this.room.localParticipant.sid === participant?.sid;

    if (track.kind === Track.Kind.Audio) {
      if (!isLocalTrack) {
        element.classList.add('hidden-audio');
        document.body.appendChild(element);
      }
      return;
    }

    const container = document.createElement('div');
    container.className = 'participant-container';
    container.id = `cont-${track.sid}`;

    const nameTag = document.createElement('div');
    nameTag.className = 'participant-name';

    // Use participant.identity directly
    const nameId = `name-${participant?.identity || track.sid}`;
    const displayName = isLocalTrack ? `${this.participantName} (You)` : (participant?.identity || 'Guest');

    let remoteMuteHtml = '';
    if (!isLocalTrack) {
      remoteMuteHtml = `
      <button class="remote-mute-btn" id="btn-mute-${track.sid}" title="Mute Participant">
        🔇
      </button>
    `;
    }

    nameTag.innerHTML = `
    <span id="${nameId}">${displayName}</span>
    <span class="mute-status" id="mute-${participant?.identity}">
      ${participant?.isMicrophoneEnabled ? '' : '🔇'}
    </span>
    ${remoteMuteHtml}
  `;

    if (track.source === Track.Source.ScreenShare) {
      element.classList.add('screen-share-video');
      this.isScreenSharing = true;
      this.videoContainer.nativeElement.classList.add('screen-share-active');
      container.appendChild(element);
      this.videoContainer.nativeElement.prepend(container);
      if (this.room.localParticipant.isScreenShareEnabled) {
        this.ShowAvatarForSharer();
      }
    } else {
      element.classList.add('camera-video');
      container.appendChild(element);
      container.appendChild(nameTag);
      this.videoContainer.nativeElement.appendChild(container);

      if (!isLocalTrack) {
        setTimeout(() => {
          const btn = document.getElementById(`btn-mute-${track.sid}`);
          if (btn) {
            btn.onclick = () => this.requestRemoteMute(participant.identity);
          }
        }, 0);
      }
    }

    this.cdr.detectChanges();
  }

  async requestRemoteMute(targetIdentity: string): Promise<void> {
    const url = `http://192.168.2.68:8080/api/live/mute-participant`;

    try {
      await lastValueFrom(
        this.http.post(url, null, {
          params: {
            room: this.roomName,
            identity: targetIdentity,
            mute: true
          }
        })
      );
      console.log(`Requested mute for ${targetIdentity}`);
    } catch (err) {
      console.error('Failed to remote mute:', err);
    }
  }

  // private attachTrack(track: RemoteTrack | Track): void {
  //   if (!this.videoContainer) return;
  //   if (document.getElementById(`track-${track.sid}`)) return;

  //   const element = track.attach();
  //   element.setAttribute('id', `track-${track.sid}`);

  //   const participant = this.getParticipantByTrack(track);
  //   const isLocalTrack = this.room.localParticipant.audioTrackPublications.has(track.sid as string) ||
  //     this.room.localParticipant.videoTrackPublications.has(track.sid as string);

  //   if (track.kind === Track.Kind.Audio) {
  //     if (!isLocalTrack) {
  //       element.classList.add('hidden-audio');
  //       document.body.appendChild(element);
  //     }
  //     return;
  //   }

  //   // 1. Create a wrapper container for the video and name tag
  //   const container = document.createElement('div');
  //   container.className = 'participant-container';
  //   container.id = `cont-${track.sid}`;

  //   // 2. Create the Name Tag overlay
  //   const nameTag = document.createElement('div');
  //   nameTag.className = 'participant-name';
  //   const displayName = isLocalTrack ? `${this.participantName} (You)` : (participant?.identity || 'Unknown');

  //   nameTag.innerHTML = `
  //   <span>${displayName}</span>
  //   <span class="mute-status" id="mute-${participant?.identity}">
  //     ${participant?.isMicrophoneEnabled ? '' : '🔇'}
  //   </span>
  // `;

  //   if (track.source === Track.Source.ScreenShare) {
  //     element.classList.add('screen-share-video');
  //     this.isScreenSharing = true;
  //     this.videoContainer.nativeElement.classList.add('screen-share-active');
  //     this.videoContainer.nativeElement.prepend(element);

  //     container.appendChild(element);
  //     this.videoContainer.nativeElement.prepend(container);

  //     if (this.room.localParticipant.isScreenShareEnabled) {
  //       this.ShowAvatarForSharer();
  //     }

  //   } else {
  //     element.classList.add('camera-video');
  //     container.appendChild(element);
  //     container.appendChild(nameTag); // Only add name tag to camera videos
  //     this.videoContainer.nativeElement.appendChild(element);
  //   }

  //   this.cdr.detectChanges();
  // }

  private ShowAvatarForSharer(): void {
    let avatar = document.getElementById('local-avatar');
    if (!avatar) {
      avatar = this.createAvatar();
      this.videoContainer.nativeElement.appendChild(avatar);
    }
    avatar.classList.add('avatar-active');

    // Hide the local camera video element if it exists to prioritize the avatar
    const localCamPub = this.room.localParticipant.getTrackPublication(Track.Source.Camera);
    if (localCamPub?.trackSid) {
      const localVideoEl = document.getElementById(`track-${localCamPub.trackSid}`);
      if (localVideoEl) localVideoEl.classList.add('hidden');
    }
  }

  private createAvatar(): HTMLDivElement {
    const avatar = document.createElement('div');
    avatar.id = 'local-avatar';
    avatar.classList.add('avatar');
    avatar.innerText = this.participantName.charAt(0).toUpperCase();
    return avatar;
  }

  private detachTrack(track: RemoteTrack | Track): void {
    const container = document.getElementById(`cont-${track.sid}`);
    if (container) {
      const videoElement = document.getElementById(`track-${track.sid}`) as HTMLMediaElement;
      if (videoElement) track.detach(videoElement);
      container.remove();
    }

    if (track.source === Track.Source.ScreenShare) {
      this.isScreenSharing = false;
      this.videoContainer.nativeElement.classList.remove('screen-share-active');

      // Find all containers that were hidden during screen share and show them
      const containers = this.videoContainer.nativeElement.querySelectorAll('.participant-container');
      containers.forEach((container: HTMLElement) => {
        container.classList.remove('hidden');
      });

      const camera = this.videoContainer.nativeElement.querySelector('.camera-video');
      if (camera) camera.classList.remove('hidden');

      const avatar = document.getElementById('local-avatar');
      if (avatar) avatar.remove();
    }

    this.cdr.detectChanges();
  }

  // Helper to find which participant owns a track
  private getParticipantByTrack(track: Track): any {
    if (this.room.localParticipant.getTrackPublication(track.source)?.trackSid === track.sid) {
      return this.room.localParticipant;
    }
    return Array.from(this.room.remoteParticipants.values()).find(p =>
      p.getTrackPublication(track.source)?.trackSid === track.sid
    );
  }

  // Update the 🔇 icon dynamically
  private updateMuteUI(participant: any): void {
    const muteIcon = document.getElementById(`mute-${participant.identity}`);
    if (muteIcon) {
      muteIcon.innerText = participant.isMicrophoneEnabled ? '' : '🔇';
    }
  }


  private subscribeParticipant(participant: RemoteParticipant): void {
    participant.trackPublications.forEach((pub) => {
      if (pub.track) this.attachTrack(pub.track, participant);
    });

    participant.on('trackSubscribed', (track) => {
      this.attachTrack(track, participant);
    });

    participant.on('trackUnsubscribed', (track) => {
      this.detachTrack(track);
    });

    participant.on(ParticipantEvent.ParticipantMetadataChanged, () => {
      const nameSpan = document.querySelector(`#cont-${participant.sid} .participant-name span`);
      if (nameSpan) {
        nameSpan.textContent = participant.identity || "Guest";
      }
    });
  }

  async joinRoom(): Promise<void> {
    if (!this.roomName || !this.participantName) {
      alert('Please enter room name and your name');
      return;
    }

    try {
      const response = await lastValueFrom(this.http.get<TokenResponse>(
        `http://192.168.2.68:8080/api/live/token?room=${this.roomName}&identity=${this.participantName}`,
        { headers: { 'Bypass-Tunnel-Reminder': 'true' } }
      ));
      this.token = response.token;

      await this.room.connect('ws://192.168.2.68:7880', this.token);
      this.currentView = 'meeting';
      this.setupDataListeners();
      this.cdr.detectChanges();

      // await this.room.localParticipant.setMicrophoneEnabled(true);
      await this.room.localParticipant.enableCameraAndMicrophone();

      // Inside joinRoom(), after room.connect
      this.room.on(RoomEvent.TrackMuted, (pub, participant) => {
        this.updateMuteUI(participant);
      });

      this.room.on(RoomEvent.TrackUnmuted, (pub, participant) => {
        this.updateMuteUI(participant);
      });

      this.room.localParticipant.trackPublications.forEach((pub) => {
        if (pub.track) this.attachTrack(pub.track, this.room.localParticipant);
      });

      this.room.localParticipant.on('localTrackPublished', (publication) => {
        if (publication.track) this.attachTrack(publication.track, this.room.localParticipant);
      });

      this.room.localParticipant.on('localTrackUnpublished', (publication) => {
        if (publication.track) this.detachTrack(publication.track);
      });

      this.room.remoteParticipants.forEach((participant) => this.subscribeParticipant(participant));

      this.room.on(RoomEvent.ParticipantConnected, (participant) => {
        this.subscribeParticipant(participant);
      });

      this.room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        participant.trackPublications.forEach((pub) => {
          if (pub.track) this.detachTrack(pub.track);
        });
      });
      this.cdr.detectChanges();
    } catch (err) {
      console.error('Error connecting to LiveKit:', err);
      alert('Could not connect to LiveKit server.');
    }
  }

  async sendMessage(): Promise<void> {
    if (!this.newMessage.trim()) return;

    const messageData = {
      sender: this.participantName,
      text: this.newMessage,
      timestamp: new Date().toISOString()
    };

    // 1. Send to LiveKit (Real-time)
    const encoder = new TextEncoder();
    const data = encoder.encode(JSON.stringify(messageData));
    await this.room.localParticipant.publishData(data, { reliable: true });

    // 2. Send to Spring Boot (Persistence/History)
    // Assuming 'this.roomDbId' is the ID of the room from your availableRooms list
    const roomDbId = this.availableRooms.find(r => r.roomName === this.roomName)?.id;

    if (roomDbId) {
      this.http.post(`http://192.168.2.68:8080/api/rooms/${roomDbId}/messages`, messageData)
        .subscribe(res => console.log('Message saved to DB'));
    }

    // 3. Update UI
    this.chatMessages.push({ sender: 'Me', text: this.newMessage });
    this.newMessage = '';
    this.cdr.detectChanges();
  }

  private setupDataListeners(): void {
    this.room.on(RoomEvent.DataReceived, (payload, participant) => {
      const decoder = new TextDecoder();
      const data = JSON.parse(decoder.decode(payload));

      this.chatMessages.push({
        sender: participant?.identity || 'Unknown',
        text: data.text,
      });
      this.cdr.detectChanges();
    });
  }

  toggleChat(): void {
    this.isChatOpen = !this.isChatOpen;
    this.cdr.detectChanges();
  }
}
