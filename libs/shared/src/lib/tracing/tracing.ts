import {NodeSDK} from '@opentelemetry/sdk-node';
import {getNodeAutoInstrumentations} from '@opentelemetry/auto-instrumentations-node';
import {OTLPTraceExporter} from '@opentelemetry/exporter-trace-otlp-http';
import {resourceFromAttributes} from '@opentelemetry/resources';
import {SEMRESATTRS_SERVICE_NAME} from '@opentelemetry/semantic-conventions';
import {PinoInstrumentation} from '@opentelemetry/instrumentation-pino';

export function initTracing(serviceName: string): void {
  if (process.env['NODE_ENV'] === 'test') return;

  const sdk = new NodeSDK({
    resource: resourceFromAttributes({[SEMRESATTRS_SERVICE_NAME]: serviceName}),
    traceExporter: new OTLPTraceExporter({
      url: `${process.env['OTEL_EXPORTER_OTLP_ENDPOINT'] ?? 'http://localhost:4318'}/v1/traces`,
    }),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': {enabled: false},
        '@opentelemetry/instrumentation-dns': {enabled: false},
      }),
      new PinoInstrumentation(),
    ],
  });

  sdk.start();
  process.on('SIGTERM', () => sdk.shutdown());
}
