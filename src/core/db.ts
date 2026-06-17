import Dexie, { type Table } from 'dexie';
import type { Job, Analysis, UserProfile } from './models';

export class RadarDatabase extends Dexie {
  jobs!: Table<Job, string>;
  analyses!: Table<Analysis, string>;
  profiles!: Table<UserProfile, number>;

  constructor() {
    super('UpworkRadarDB');
    this.version(1).stores({
      jobs: 'id, state, scannedAt',
      analyses: 'jobId, totalScore, winProbability, recommendation',
      profiles: 'id'
    });
  }
}

export const db = new RadarDatabase();
