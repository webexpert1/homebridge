export class SessionResponseDto {
    id: string;
    deviceName?: string | null;
    userAgent?: string | null;
    ipAddress?: string | null;
    lastUsedAt?: Date | null;
    createdAt: Date;
    expiresAt: Date;
  }