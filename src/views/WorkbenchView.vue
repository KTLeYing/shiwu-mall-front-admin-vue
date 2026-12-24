<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  ElButton,
  ElSelect,
  ElOption,
  ElTable,
  ElTableColumn,
  ElAlert,
  ElSkeleton,
} from 'element-plus'
import * as echarts from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { getDashboard, type Dashboard } from '@/api/operations'
import { getRequestErrorMessage } from '@/utils/request'
import { formatMoney } from '@/types/product'
echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])
const days = ref(7)
const data = ref<Dashboard | null>(null)
const busy = ref(false)
const error = ref('')
const chartElement = ref<HTMLElement>()
let chart: echarts.ECharts | undefined
let observer: ResizeObserver | undefined
let generation = 0
let disposed = false
async function load() {
  const current = ++generation
  busy.value = true
  error.value = ''
  try {
    const result = await getDashboard(days.value)
    if (disposed || current !== generation) {
      return
    }
    data.value = result
    await nextTick()
    if (disposed || current !== generation || !chartElement.value) {
      return
    }
    chart ??= echarts.init(chartElement.value)
    chart.setOption({
      color: ['#23786d', '#c69a58'],
      tooltip: { trigger: 'axis' },
      legend: { data: ['支付金额（元）', '订单数'] },
      grid: { left: 65, right: 48, bottom: 35, top: 45 },
      xAxis: { type: 'category', data: result.trend.map((item) => item.date.slice(5)) },
      yAxis: [
        { type: 'value', name: '元' },
        { type: 'value', name: '单', minInterval: 1 },
      ],
      series: [
        {
          name: '支付金额（元）',
          type: 'line',
          smooth: true,
          data: result.trend.map((item) => item.paidAmount / 100),
        },
        {
          name: '订单数',
          type: 'bar',
          yAxisIndex: 1,
          data: result.trend.map((item) => item.orderCount),
        },
      ],
    })
    if (!observer) {
      observer = new ResizeObserver(() => chart?.resize())
      observer.observe(chartElement.value)
    }
  } catch (failure) {
    if (current === generation && !disposed) {
      error.value = getRequestErrorMessage(failure)
    }
  } finally {
    if (current === generation && !disposed) {
      busy.value = false
    }
  }
}
onMounted(load)
onBeforeUnmount(() => {
  disposed = true
  generation++
  observer?.disconnect()
  chart?.dispose()
})
</script>
<template>
  <section>
    <div class="page-heading">
      <div>
        <span class="section-eyebrow">BUSINESS OVERVIEW</span>
        <h1>运营工作台</h1>
        <p class="muted">从订单、销售与会员，了解商城的日常变化</p>
      </div>
      <ElButton :loading="busy" @click="load">刷新数据</ElButton>
    </div>
    <ElAlert v-if="error" :title="error" type="error" show-icon :closable="false" />
    <ElAlert
      v-if="data?.demo"
      title="演示统计：支付来自模拟渠道，不代表真实资金收入；日期按北京时间统计"
      type="info"
      show-icon
      :closable="false"
    />
    <ElSkeleton v-if="busy && !data" :rows="5" animated />
    <template v-if="data">
      <div class="metric-grid">
        <article class="metric-card">
          <span>订单总数</span><strong>{{ data.orderCount }}</strong
          ><small>包含取消与关闭订单</small>
        </article>
        <article class="metric-card">
          <span>支付成功金额</span><strong>¥ {{ formatMoney(data.paidAmount) }}</strong
          ><small>历史支付成功金额，退款单独统计</small>
        </article>
        <article class="metric-card">
          <span>待发货订单</span><strong>{{ data.pendingShipmentCount }}</strong
          ><small>待处理的履约任务</small>
        </article>
        <article class="metric-card">
          <span>今日新增会员</span><strong>{{ data.todayMemberCount }}</strong
          ><small>会员总数 {{ data.memberCount }}</small>
        </article>
      </div>
      <article class="surface report-card">
        <div class="chart-heading">
          <div>
            <h2>销售趋势</h2>
            <p class="muted">
              退款 ¥ {{ formatMoney(data.refundAmount) }} · 净支付 ¥
              {{ formatMoney(data.netPaidAmount) }}
            </p>
          </div>
          <ElSelect v-model="days" style="width: 130px" aria-label="统计天数" @change="load"
            ><ElOption :value="7" label="近7天" /><ElOption :value="30" label="近30天"
          /></ElSelect>
        </div>
        <div
          ref="chartElement"
          class="sales-chart"
          role="img"
          aria-label="支付金额与订单数趋势图"
        />
      </article>
      <article class="surface report-card">
        <h2>热销商品</h2>
        <p class="muted">按所选时间范围的已支付商品数量排行</p>
        <ElTable :data="data.hotProducts" empty-text="这段时间还没有销售记录"
          ><ElTableColumn type="index" label="排名" width="70" /><ElTableColumn
            prop="name"
            label="商品名称"
            min-width="180"
          /><ElTableColumn prop="quantity" label="销量" width="120" /><ElTableColumn
            label="商品成交金额"
            width="170"
            ><template #default="{ row }">¥ {{ formatMoney(row.amount) }}</template></ElTableColumn
          ></ElTable
        >
      </article>
    </template>
  </section>
</template>
<style scoped>
.report-card {
  margin-top: 22px;
  padding: 24px;
}
.chart-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.sales-chart {
  width: 100%;
  height: 340px;
}
h2 {
  margin: 0 0 10px;
}
.metric-grid {
  margin-top: 22px;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
@media (max-width: 1100px) {
  .metric-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 600px) {
  .metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
