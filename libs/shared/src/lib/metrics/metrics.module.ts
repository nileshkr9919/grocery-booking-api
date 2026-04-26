import {Module} from '@nestjs/common';
import {PrometheusModule} from '@willsoto/nestjs-prometheus';
import {appMetricsProviders} from './metrics.provider';
import {AppMetricsService} from './app-metrics.service';

@Module({
  imports: [PrometheusModule.register()],
  providers: [...appMetricsProviders, AppMetricsService],
  exports: [PrometheusModule, AppMetricsService],
})
export class MetricsModule {}
