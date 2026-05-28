import type { Router } from 'express';
import {
  createBookkeepingInvoice,
  createCustomer,
  createInvoicePaymentLink,
  createPaymentLink,
  getPaymentLink,
  parseWebhookEvent,
} from './makepay';

interface DirectusContext {
  env: Record<string, string | undefined>;
  emitter?: {
    emit(event: string, payload: unknown): void;
  };
  logger?: {
    error(error: unknown): void;
  };
}

export default {
  id: 'makepay',
  handler: (router: Router, context: DirectusContext) => {
    router.post('/payment-links', async (request, response, next) => {
      try {
        response.json(await createPaymentLink(context.env, request.body?.payload ?? request.body));
      } catch (error) {
        next(error);
      }
    });

    router.get('/payment-links/:uid', async (request, response, next) => {
      try {
        response.json(await getPaymentLink(context.env, request.params.uid));
      } catch (error) {
        next(error);
      }
    });

    router.post('/customers', async (request, response, next) => {
      try {
        response.json(await createCustomer(context.env, request.body));
      } catch (error) {
        next(error);
      }
    });

    router.post('/bookkeeping/invoices', async (request, response, next) => {
      try {
        response.json(await createBookkeepingInvoice(context.env, request.body));
      } catch (error) {
        next(error);
      }
    });

    router.post('/bookkeeping/invoices/:invoiceId/payment-link', async (request, response, next) => {
      try {
        response.json(await createInvoicePaymentLink(context.env, request.params.invoiceId, request.body ?? {}));
      } catch (error) {
        next(error);
      }
    });

    router.post('/webhooks', (request, response, next) => {
      try {
        const rawBody = (request as any).rawBody?.toString('utf8') ?? JSON.stringify(request.body ?? {});
        const signature = request.header('x-makepay-signature') ?? undefined;
        const event = parseWebhookEvent(rawBody, signature, context.env.MAKEPAY_WEBHOOK_SECRET ?? '');
        context.emitter?.emit('makepay.webhook', event);
        response.json({ ok: true, event });
      } catch (error) {
        context.logger?.error(error);
        next(error);
      }
    });
  },
};
