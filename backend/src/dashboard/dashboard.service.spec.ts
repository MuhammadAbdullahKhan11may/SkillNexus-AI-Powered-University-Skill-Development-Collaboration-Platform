import type { ProfileDto } from '../profile/profile.mapper';
import { profileCompletion } from './dashboard.service';

const base: ProfileDto = {
  id: 'u1',
  name: 'Sara',
  email: 's@x.test',
  education: '',
  bio: '',
  skills: [],
  interests: [],
  careerId: null,
  avatarColor: 'purple',
  discoverable: false,
};

describe('profileCompletion', () => {
  it('counts six equal checks and lists what is missing', () => {
    expect(profileCompletion(base)).toEqual({ percentage: 17, missing: ['education', 'bio', 'skills', 'interests', 'career'] });
    expect(
      profileCompletion({ ...base, education: 'BS CS', bio: 'Hi', skills: [{ name: 'SQL', level: 2 }], interests: ['AI'], careerId: 'frontend' }),
    ).toEqual({ percentage: 100, missing: [] });
  });

  it('treats whitespace-only text as missing', () => {
    expect(profileCompletion({ ...base, name: '  ', education: ' ' }).missing).toContain('name');
  });
});
