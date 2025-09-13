import { type User, type InsertUser, type CodeConversionRequest, type CodeConversionResult } from "@shared/schema";
import { randomUUID } from "crypto";

// modify the interface with any CRUD methods
// you might need

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Code conversion methods
  convertPythonCode(request: CodeConversionRequest): Promise<CodeConversionResult>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async convertPythonCode(request: CodeConversionRequest): Promise<CodeConversionResult> {
    const { PythonRequestsConverter } = await import('./utils/pythonConverter');
    const converter = new PythonRequestsConverter();
    return converter.convertCode(request);
  }
}

export const storage = new MemStorage();
