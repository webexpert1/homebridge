import {
    ConflictException,
    Injectable,
    NotFoundException,
  } from '@nestjs/common';
  import { PrismaService } from '../database/prisma.service';
  import { User } from '@prisma/client';
  
  @Injectable()
  export class UsersService {
    constructor(private readonly prisma: PrismaService) {}
  
    async findByEmail(email: string): Promise<User | null> {
      return this.prisma.user.findUnique({
        where: { email },
      });
    }
  
    async findById(id: string): Promise<User> {
      const user = await this.prisma.user.findUnique({
        where: { id },
      });
  
      if (!user) {
        throw new NotFoundException('User not found');
      }
  
      return user;
    }
  
    async create(data: {
      email: string;
      passwordHash: string;
      firstName?: string;
      lastName?: string;
    }): Promise<User> {
      const existingUser = await this.findByEmail(data.email);
  
      if (existingUser) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
  
      return this.prisma.user.create({
        data,
      });
    }
  }