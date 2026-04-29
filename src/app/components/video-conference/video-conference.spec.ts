import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VideoConference } from './video-conference';

describe('VideoConference', () => {
  let component: VideoConference;
  let fixture: ComponentFixture<VideoConference>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VideoConference],
    }).compileComponents();

    fixture = TestBed.createComponent(VideoConference);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
