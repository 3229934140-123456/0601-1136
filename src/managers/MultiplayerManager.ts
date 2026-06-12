import EventEmitter from 'eventemitter3';
import { BaseManager } from './BaseManager';
import type {
  TeamState,
  TourMember,
  MemberRole,
  TeamAlert,
  Vector3
} from '../types';

export class MultiplayerManager extends BaseManager {
  private teamState: TeamState | null = null;
  private alerts: TeamAlert[] = [];
  private memberUpdateInterval: number | null = null;
  private lagCheckInterval: number | null = null;
  private laggingThreshold: number = 50;
  private maxLaggingDistance: number = 100;
  private memberPositions: Map<string, { position: Vector3; timestamp: number }> = new Map();

  constructor(emitter: EventEmitter) {
    super(emitter);
  }

  public async initialize(): Promise<void> {
    if (this.destroyed) {
      throw this.createError('MULTIPLAYER_DESTROYED', '多人同游管理器已销毁');
    }
    this.initialized = true;
  }

  public createTeam(
    options: {
      teamId?: string;
      teamName: string;
      leaderId: string;
      leaderName: string;
      leaderAvatarUrl: string;
      maxMembers?: number;
      isPrivate?: boolean;
    }
  ): TeamState {
    const {
      teamId = this.generateTeamId(),
      teamName,
      leaderId,
      leaderName,
      leaderAvatarUrl,
      maxMembers = 10,
      isPrivate = false
    } = options;

    const leader: TourMember = {
      id: this.generateMemberId(),
      userId: leaderId,
      displayName: leaderName,
      avatarUrl: leaderAvatarUrl,
      role: 'leader',
      isOnline: true,
      currentSpotId: null,
      position: { x: 0, y: 0, z: 0 },
      lastActiveTime: Date.now()
    };

    this.teamState = {
      teamId,
      teamName,
      leaderId,
      members: [leader],
      currentRouteId: null,
      currentSpotId: null,
      isPrivate,
      maxMembers
    };

    this.startMemberMonitoring();
    return this.teamState;
  }

  public joinTeam(
    teamId: string,
    memberInfo: {
      userId: string;
      displayName: string;
      avatarUrl: string;
    }
  ): TourMember | null {
    if (!this.teamState || this.teamState.teamId !== teamId) {
      const error = this.createError(
        'TEAM_NOT_FOUND',
        `未找到队伍: ${teamId}`
      );
      this.emit('error', error);
      return null;
    }

    if (this.teamState.members.length >= this.teamState.maxMembers) {
      const error = this.createError(
        'TEAM_FULL',
        '队伍人数已满'
      );
      this.emit('error', error);
      return null;
    }

    const existingMember = this.teamState.members.find(m => m.userId === memberInfo.userId);
    if (existingMember) {
      existingMember.isOnline = true;
      existingMember.lastActiveTime = Date.now();
      this.emit('team:member:joined', existingMember);
      return existingMember;
    }

    const newMember: TourMember = {
      id: this.generateMemberId(),
      userId: memberInfo.userId,
      displayName: memberInfo.displayName,
      avatarUrl: memberInfo.avatarUrl,
      role: 'member',
      isOnline: true,
      currentSpotId: null,
      position: { x: 0, y: 0, z: 0 },
      lastActiveTime: Date.now()
    };

    this.teamState.members.push(newMember);
    this.emit('team:member:joined', newMember);
    return newMember;
  }

  public leaveTeam(userId: string): boolean {
    if (!this.teamState) return false;

    const index = this.teamState.members.findIndex(m => m.userId === userId);
    if (index === -1) return false;

    const leavingMember = this.teamState.members[index];

    if (leavingMember.role === 'leader' && this.teamState.members.length > 1) {
      this.transferLeadership(this.teamState.members[1].userId);
    }

    this.teamState.members.splice(index, 1);
    this.emit('team:member:left', leavingMember.id);

    if (this.teamState.members.length === 0) {
      this.destroyTeam();
    }

    return true;
  }

  public destroyTeam(): void {
    this.stopMemberMonitoring();
    if (this.teamState) {
      this.teamState.members.forEach(m => {
        this.emit('team:member:left', m.id);
      });
    }
    this.teamState = null;
    this.alerts = [];
    this.memberPositions.clear();
  }

  public getTeamState(): TeamState | null {
    if (!this.teamState) return null;
    return {
      ...this.teamState,
      members: this.teamState.members.map(m => ({ ...m }))
    };
  }

  public getMembers(): TourMember[] {
    if (!this.teamState) return [];
    return this.teamState.members.map(m => ({ ...m }));
  }

  public getMember(userId: string): TourMember | undefined {
    return this.teamState?.members.find(m => m.userId === userId);
  }

  public getLeader(): TourMember | null {
    if (!this.teamState) return null;
    const leader = this.teamState.members.find(m => m.role === 'leader');
    return leader || null;
  }

  public isLeader(userId: string): boolean {
    return this.getLeader()?.userId === userId;
  }

  public transferLeadership(newLeaderUserId: string): boolean {
    if (!this.teamState) return false;

    const newLeader = this.teamState.members.find(m => m.userId === newLeaderUserId);
    if (!newLeader) return false;

    const currentLeader = this.teamState.members.find(m => m.role === 'leader');
    if (currentLeader) {
      currentLeader.role = 'member';
    }

    newLeader.role = 'leader';
    this.teamState.leaderId = newLeaderUserId;

    return true;
  }

  public setMemberRole(userId: string, role: MemberRole): boolean {
    const member = this.teamState?.members.find(m => m.userId === userId);
    if (!member) return false;

    if (role === 'leader') {
      return this.transferLeadership(userId);
    }

    member.role = role;
    return true;
  }

  public updateMemberPosition(
    userId: string,
    position: Vector3,
    spotId?: string
  ): boolean {
    const member = this.teamState?.members.find(m => m.userId === userId);
    if (!member) return false;

    member.position = { ...position };
    member.lastActiveTime = Date.now();
    if (spotId !== undefined) {
      member.currentSpotId = spotId;
    }

    this.memberPositions.set(userId, {
      position: { ...position },
      timestamp: Date.now()
    });

    return true;
  }

  public setMemberOnline(userId: string, online: boolean): boolean {
    const member = this.teamState?.members.find(m => m.userId === userId);
    if (!member) return false;

    member.isOnline = online;
    if (online) {
      member.lastActiveTime = Date.now();
    }

    return true;
  }

  public setCurrentRoute(routeId: string | null): void {
    if (this.teamState) {
      this.teamState.currentRouteId = routeId;
    }
  }

  public setCurrentSpot(spotId: string | null): void {
    if (this.teamState) {
      this.teamState.currentSpotId = spotId;
    }
  }

  public requestGather(
    leaderId: string,
    options: {
      message?: string;
      position?: Vector3;
      spotId?: string;
    } = {}
  ): TeamAlert | null {
    if (!this.teamState || !this.isLeader(leaderId)) {
      const error = this.createError(
        'NOT_LEADER',
        '只有队长可以发起集合'
      );
      this.emit('error', error);
      return null;
    }

    const leader = this.getLeader();
    const alert: TeamAlert = {
      id: this.generateAlertId(),
      type: 'gather',
      fromMemberId: leaderId,
      message: options.message,
      timestamp: Date.now(),
      position: options.position || leader?.position,
      spotId: options.spotId || this.teamState.currentSpotId || undefined
    };

    this.alerts.push(alert);
    this.emit('team:alert', alert);
    this.emit('team:gather:requested', leaderId, alert.position || { x: 0, y: 0, z: 0 }, alert.spotId);

    return alert;
  }

  public checkLaggingMembers(): TourMember[] {
    if (!this.teamState) return [];

    const leader = this.getLeader();
    if (!leader) return [];

    const laggingMembers: TourMember[] = [];
    const now = Date.now();

    for (const member of this.teamState.members) {
      if (member.role === 'leader' || !member.isOnline) continue;

      const lastUpdate = this.memberPositions.get(member.userId);
      if (!lastUpdate) continue;

      const timeSinceUpdate = now - lastUpdate.timestamp;
      if (timeSinceUpdate > this.laggingThreshold * 1000) {
        laggingMembers.push(member);
        continue;
      }

      const distance = this.calculateDistance(leader.position, lastUpdate.position);
      if (distance > this.maxLaggingDistance) {
        laggingMembers.push(member);
      }
    }

    for (const member of laggingMembers) {
      const distance = this.calculateDistance(
        leader.position,
        this.memberPositions.get(member.userId)?.position || member.position
      );

      const alert: TeamAlert = {
        id: this.generateAlertId(),
        type: 'lagging',
        fromMemberId: leader.userId,
        toMemberId: member.userId,
        message: `${member.displayName} 已掉队`,
        timestamp: Date.now(),
        position: leader.position
      };
      this.alerts.push(alert);
      this.emit('team:alert', alert);
      this.emit('team:member:lagging', member.userId, distance);
    }

    return laggingMembers;
  }

  public sendMessage(
    fromUserId: string,
    message: string,
    toUserId?: string
  ): TeamAlert | null {
    if (!this.teamState) return null;

    const fromMember = this.teamState.members.find(m => m.userId === fromUserId);
    if (!fromMember) return null;

    const alert: TeamAlert = {
      id: this.generateAlertId(),
      type: 'message',
      fromMemberId: fromUserId,
      toMemberId: toUserId,
      message,
      timestamp: Date.now()
    };

    this.alerts.push(alert);
    this.emit('team:alert', alert);

    return alert;
  }

  public getAlerts(
    options: {
      type?: TeamAlert['type'];
      since?: number;
      limit?: number;
    } = {}
  ): TeamAlert[] {
    let result = [...this.alerts];

    if (options.type) {
      result = result.filter(a => a.type === options.type);
    }
    if (options.since) {
      result = result.filter(a => a.timestamp >= options.since);
    }
    if (options.limit) {
      result = result.slice(-options.limit);
    }

    return result;
  }

  public getOnlineMemberCount(): number {
    return this.teamState?.members.filter(m => m.isOnline).length || 0;
  }

  public getMemberCount(): number {
    return this.teamState?.members.length || 0;
  }

  public setLaggingThreshold(seconds: number): void {
    this.laggingThreshold = Math.max(5, seconds);
  }

  public setMaxLaggingDistance(units: number): void {
    this.maxLaggingDistance = Math.max(10, units);
  }

  private startMemberMonitoring(): void {
    this.stopMemberMonitoring();

    this.memberUpdateInterval = window.setInterval(() => {
      if (this.destroyed || !this.teamState) return;

      const now = Date.now();
      for (const member of this.teamState.members) {
        const lastUpdate = this.memberPositions.get(member.userId);
        if (lastUpdate && now - lastUpdate.timestamp > this.laggingThreshold * 1000 * 2) {
          member.isOnline = false;
        }
      }
    }, 10000);

    this.lagCheckInterval = window.setInterval(() => {
      if (!this.destroyed) {
        this.checkLaggingMembers();
      }
    }, 15000);
  }

  private stopMemberMonitoring(): void {
    if (this.memberUpdateInterval !== null) {
      clearInterval(this.memberUpdateInterval);
      this.memberUpdateInterval = null;
    }
    if (this.lagCheckInterval !== null) {
      clearInterval(this.lagCheckInterval);
      this.lagCheckInterval = null;
    }
  }

  private calculateDistance(a: Vector3, b: Vector3): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private generateTeamId(): string {
    return `team_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateMemberId(): string {
    return `member_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateAlertId(): string {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  public destroy(): void {
    super.destroy();
    this.destroyTeam();
  }
}
