import { compare as comparePlans, review } from "./compare";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Module,
  Param,
  Query,
  Req,
  Injectable,
  ExecutionContext,
  BadRequestException,
  UnauthorizedException,
  ValidationPipe,
  Header,
} from "@nestjs/common";
import { static as files, Request, Response, NextFunction } from "express";
import { compare, hashSync } from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID, randomBytes } from "node:crypto";
import { hostname } from "node:os";
import { collectDefaultMetrics, register, Histogram } from "prom-client";
import { init, db, Ledger } from "./store";
import { Command, Login } from "./night";
import { sky, chord, probability, model, search, evaluate, cleanIds } from "./sky";

const secret = process.env.JWT_SECRET || randomBytes(48).toString("hex");
if (
  process.env.DATABASE_URL &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
) {
  throw new Error("Set a shared signing key");
}

const credentials = new Map(
  ["director", "observer", "analyst"].map((role) => {
    const pass = process.env[role.toUpperCase() + "_PASSWORD"];
    if (process.env.DATABASE_URL && !pass) {
      throw new Error("Configure role passwords");
    }
    return [role, hashSync(pass || role + "-local", 10)];
  }),
);

const auth = { issuer: "umbra", audience: "console" };

const latency = new Histogram({
  name: "umbra_http_seconds",
  help: "HTTP latency",
  labelNames: ["method", "status"],
  buckets: [0.005, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});
collectDefaultMetrics();

function parseVersionQuery(at?: string): number | undefined {
  if (at === undefined || at === "") return undefined;
  const n = Number(at);
  if (!Number.isInteger(n) || n < 0) {
    throw new BadRequestException("Version parameter 'at' must be a non-negative integer.");
  }
  return n;
}

@Injectable()
class Session {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest();
    try {
      const payload = jwt.verify(
        (req.headers.authorization || "").replace(/^Bearer /, ""),
        secret,
        { ...auth, algorithms: ["HS256"] },
      );
      req.actor = payload.sub;
    } catch {
      throw new UnauthorizedException("Invalid or expired session token.");
    }
    if (req.params.id && !/^[a-z0-9-]{1,40}$/.test(req.params.id)) {
      throw new BadRequestException(
        "Campaign name must be 1 to 40 lowercase letters, digits, or hyphens.",
      );
    }
    return true;
  }
}

@Controller()
class Public {
  @Get("health")
  async health() {
    await db.query("SELECT 1");
    return { ok: true, node: hostname(), model: model.version };
  }

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4")
  metrics() {
    return register.metrics();
  }

  @Post("login")
  async login(@Body() input: Login) {
    const hash = credentials.get(input.name);
    if (!hash || !(await compare(input.password, hash))) {
      throw new UnauthorizedException("Invalid credentials.");
    }
    return {
      role: input.name,
      token: jwt.sign({}, secret, {
        ...auth,
        subject: input.name,
        expiresIn: "45m",
      }),
    };
  }
}

@Controller("api")
@UseGuards(Session)
class ConsoleApi {
  constructor(private readonly ledger: Ledger) {}

  @Get("sky")
  catalogue() {
    return {
      ...sky,
      model,
      stations: sky.stations.map((s) => ({
        ...s,
        p: probability(s),
        predictions: sky.hypotheses.map((h) => chord(s, h, sky.speed)),
      })),
    };
  }

  @Get("model")
  modelInfo() {
    return model;
  }

  @Get("search")
  solve(@Query("exclude") exclude = "") {
    return search(sky, cleanIds(exclude));
  }

  @Get("compare")
  plans(@Query("exclude") exclude = "", @Query("extra") extra = "0") {
    return comparePlans(cleanIds(exclude), Number(extra));
  }

  @Get("night/:id/review")
  async review(
    @Param("id") id: string,
    @Query("omit") omit?: string,
    @Query("at") at?: string,
  ) {
    return review(await this.ledger.read(id, parseVersionQuery(at)), omit);
  }

  @Get("score")
  score(@Query("sites") sites = "") {
    return evaluate(sky, cleanIds(sites));
  }

  @Get("night/:id")
  state(@Param("id") id: string, @Query("at") at?: string) {
    return this.ledger.read(id, parseVersionQuery(at));
  }

  @Get("night/:id/events")
  events(@Param("id") id: string) {
    return this.ledger.events(id);
  }

  @Post("night/:id")
  command(
    @Param("id") id: string,
    @Body() c: Command,
    @Req() req: Request & { actor: string },
  ) {
    return this.ledger.apply(id, c, req.actor);
  }
}

@Module({ controllers: [Public, ConsoleApi], providers: [Session, Ledger] })
class App {}

async function main() {
  await init();
  const app = await NestFactory.create(App);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incoming = req.headers["x-request-id"];
    const request =
      typeof incoming === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(incoming)
        ? incoming
        : randomUUID();
    const stop = latency.startTimer();
    res.setHeader("X-Request-Id", request);
    res.setHeader("X-Node", hostname());
    res.on("finish", () => {
      const seconds = stop({
        method: req.method,
        status: String(res.statusCode),
      });
      // Structured log — never records password or Authorization header/token!
      console.log(
        JSON.stringify({
          request,
          node: hostname(),
          method: req.method,
          path: req.path,
          status: res.statusCode,
          seconds,
        }),
      );
    });
    next();
  });
  app.use(files("public"));
  await app.listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || "127.0.0.1",
  );
}
void main();
