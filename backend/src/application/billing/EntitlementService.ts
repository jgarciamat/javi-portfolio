import { PaymentRequiredError } from '@domain/errors';
import {
  PlanId,
  RENTA_PASS_DAYS,
  RentaAccess,
  rentaAccessOf,
  emptySubscription,
  SubscriptionProps,
  newTrial,
  planOf,
  trialDaysLeft,
} from '@domain/model/Subscription';
import { RentaPassRepository, SubscriptionRepository } from '@domain/ports/repositories';
import { Clock } from '@domain/ports/services';
import { LimitedResource, PLAN_LIMITS, PlanLimits, PremiumFeature } from '@domain/services/plans';

export interface PlanStatus {
  plan: PlanId;
  limits: PlanLimits;
  subscription: SubscriptionProps | null;
  trialDaysLeft: number;
}

const RESOURCE_LABELS: Record<LimitedResource, string> = {
  accounts: 'cuentas',
  budgets: 'presupuestos',
  goals: 'metas',
  recurringRules: 'movimientos recurrentes',
  customAlerts: 'alertas',
  rentaCalculations: 'cálculos de la Renta',
  autonomoDrafts: 'borradores de autónomo',
  autonomoPdfs: 'PDF de borradores de autónomo este trimestre',
  assets: 'inversiones y deudas',
  imports: 'importaciones de extractos',
  captures: 'pagos detectados este mes',
};

/** Answers "what can this user do right now?" and enforces it. */
export class EntitlementService {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly clock: Clock,
    private readonly passes: RentaPassRepository,
    /** Local development: the draft reader is open to everybody. */
    private readonly draftOpen = false
  ) {}

  /** Whether the person can read a tax return draft, and what is missing when they cannot. */
  rentaAccess(userId: string): RentaAccess {
    const access = rentaAccessOf(
      this.subscriptions.get(userId),
      this.passes.endsAt(userId),
      this.clock.now()
    );
    return this.draftOpen && !access.draft.allowed
      ? { ...access, draft: { allowed: true, reason: 'pass' } }
      : access;
  }

  /** The one-month pass: added after the current one, or from today. */
  grantRentaPass(userId: string): string {
    const now = this.clock.now();
    const current = this.passes.endsAt(userId);
    const base = Math.max(now.getTime(), current ? new Date(current).getTime() : 0);
    const endsAt = new Date(base + RENTA_PASS_DAYS * 24 * 60 * 60 * 1000).toISOString();
    this.passes.set(userId, endsAt);
    return endsAt;
  }

  revokeRentaPass(userId: string): void {
    this.passes.remove(userId);
  }

  status(userId: string): PlanStatus {
    const now = this.clock.now();
    const subscription = this.subscriptions.get(userId);
    const plan = planOf(subscription, now);
    return {
      plan,
      limits: PLAN_LIMITS[plan],
      subscription,
      trialDaysLeft: trialDaysLeft(subscription, now),
    };
  }

  plan(userId: string): PlanId {
    return planOf(this.subscriptions.get(userId), this.clock.now());
  }

  limits(userId: string): PlanLimits {
    return PLAN_LIMITS[this.plan(userId)];
  }

  isPremium(userId: string): boolean {
    return this.plan(userId) === 'premium';
  }

  assertFeature(userId: string, feature: PremiumFeature): void {
    if (!this.limits(userId).features[feature]) {
      throw new PaymentRequiredError('PREMIUM_REQUIRED', 'Esta función es parte de Premium', {
        feature,
      });
    }
  }

  /** `current` is how many the user already has; creating one more must stay within the limit. */
  assertCanCreate(userId: string, resource: LimitedResource, current: number): void {
    const limit = this.limits(userId).resources[resource];
    if (current >= limit) {
      throw new PaymentRequiredError(
        'PLAN_LIMIT',
        `Has llegado al máximo del plan gratuito para ${RESOURCE_LABELS[resource]}: ${limit}`,
        { resource, limit }
      );
    }
  }

  /**
   * Extra Premium days (invitations, the crypto ranking prize): added after the current trial
   * end or from today (with `afterPaidPeriod`, also after the paid period). Lifetime users
   * already have everything.
   */
  grantDays(userId: string, days: number, options: { afterPaidPeriod?: boolean } = {}): boolean {
    const now = this.clock.now();
    const sub = this.subscriptions.get(userId) ?? emptySubscription(userId, now);
    if (sub.lifetime) return false;
    // A prize is added after the Premium already paid for, so it is never lost in the overlap.
    const paidUntil =
      options.afterPaidPeriod && sub.source !== 'trial' && sub.currentPeriodEnd
        ? new Date(sub.currentPeriodEnd).getTime()
        : 0;
    const base = Math.max(
      now.getTime(),
      sub.trialEndsAt ? new Date(sub.trialEndsAt).getTime() : 0,
      paidUntil
    );
    this.subscriptions.save({
      ...sub,
      status: sub.status === 'none' ? 'trialing' : sub.status,
      trialEndsAt: new Date(base + days * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: now.toISOString(),
    });
    return true;
  }

  /** New users get the trial once; a user that already had any subscription keeps it. */
  grantTrial(userId: string): void {
    if (this.subscriptions.get(userId)) return;
    this.subscriptions.save(newTrial(userId, this.clock.now()));
  }
}
