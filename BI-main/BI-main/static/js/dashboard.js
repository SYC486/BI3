// 全局变量存储图表实例
let charts = {};

// 页面加载完成后初始化（确保DOM完全加载）
document.addEventListener('DOMContentLoaded', function() {
    // 初始化所有图表
    initCharts();

    // 加载所有数据
    loadAllData();

    // 设置定时刷新（每30秒）
    setInterval(loadAllData, 30000);

    // 绑定所有事件（添加存在性检查）
    bindAllEvents();
});

// 统一绑定所有事件（添加存在性检查，避免null错误）
function bindAllEvents() {
    // 预警下拉框交互
    const alertButton = document.getElementById('alert-button');
    const alertDropdown = document.getElementById('alert-dropdown');
    if (alertButton && alertDropdown) {
        alertButton.addEventListener('click', function(e) {
            e.stopPropagation();
            alertDropdown.classList.toggle('hidden');
        });

        // 点击页面其他地方关闭下拉框
        document.addEventListener('click', function() {
            alertDropdown.classList.add('hidden');
        });

        // 阻止下拉框内部点击事件冒泡
        alertDropdown.addEventListener('click', function(e) {
            e.stopPropagation();
        });
    }

    // 设备选择下拉框事件
    const equipSelect = document.getElementById('equipment-select');
    if (equipSelect) {
        equipSelect.addEventListener('change', function() {
            loadPredictionData(this.value);
        });
    }

    // 预警筛选事件绑定
    const filterSelects = [
        'alert-type-filter',
        'alert-severity-filter',
        'alert-time-filter',
        'alert-status-filter'
    ];

    // 筛选条件变化时自动筛选
    filterSelects.forEach(id => {
        const elem = document.getElementById(id);
        if (elem) {
            elem.addEventListener('change', filterAlerts);
            elem.addEventListener('keyup', function(e) {
                if (e.key === 'Enter') {
                    filterAlerts();
                }
            });
        }
    });

    // 重置筛选按钮
    const resetFilterBtn = document.getElementById('reset-filter-btn');
    if (resetFilterBtn) {
        resetFilterBtn.addEventListener('click', resetFilters);
    }

    // 生产进度产线筛选事件
    const productionLineSelect = document.getElementById('production-line-select');
    if (productionLineSelect) {
        productionLineSelect.addEventListener('change', function() {
            loadProductionData(this.value);
        });
    }

    // 刷新按钮事件
    const refreshButtons = {
        'refresh-production-btn': () => {
            const line = document.getElementById('production-line-select')?.value;
            loadProductionData(line);
        },
        'refresh-equipment-btn': loadEquipmentData,
        'refresh-quality-btn': loadQualityData,
        'refresh-materials-btn': loadMaterialsData,
        'refresh-safety-btn': loadSafetyData,
        'refresh-alerts-btn': loadAlertsData
    };

    Object.keys(refreshButtons).forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            btn.addEventListener('click', refreshButtons[id]);
        }
    });
}

// 初始化所有图表
function initCharts() {
    // 生产进度图表
    const productionCtx = document.getElementById('production-chart');
    if (productionCtx) {
        charts.production = new Chart(productionCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '计划产量',
                        data: [],
                        backgroundColor: 'rgba(22, 93, 255, 0.2)',
                        borderColor: 'rgba(22, 93, 255, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                    },
                    {
                        label: '实际产量',
                        data: [],
                        backgroundColor: 'rgba(22, 93, 255, 0.8)',
                        borderColor: 'rgba(22, 93, 255, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) label += ': ';
                                if (context.parsed.y !== null) {
                                    label += context.parsed.y + ' 件';
                                }
                                return label;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: '产量 (件)'
                        }
                    }
                }
            }
        });
    }

    // 质量控制图表
    const qualityCtx = document.getElementById('quality-chart');
    if (qualityCtx) {
        charts.quality = new Chart(qualityCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '合格数量',
                        data: [],
                        backgroundColor: 'rgba(82, 196, 26, 0.7)',
                        borderColor: 'rgba(82, 196, 26, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                    },
                    {
                        label: '不合格数量',
                        data: [],
                        backgroundColor: 'rgba(255, 77, 79, 0.7)',
                        borderColor: 'rgba(255, 77, 79, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: '数量 (件)'
                        }
                    }
                }
            }
        });
    }

    // 物料库存图表
    const materialsCtx = document.getElementById('materials-stock-chart');
    if (materialsCtx) {
        charts.materials = new Chart(materialsCtx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '当前库存',
                        data: [],
                        backgroundColor: 'rgba(24, 144, 255, 0.7)',
                        borderColor: 'rgba(24, 144, 255, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                    },
                    {
                        label: '安全库存',
                        data: [],
                        backgroundColor: 'rgba(250, 173, 20, 0.3)',
                        borderColor: 'rgba(250, 173, 20, 1)',
                        borderWidth: 1,
                        barPercentage: 0.6,
                        type: 'line',
                        fill: false,
                        pointRadius: 3,
                        pointBackgroundColor: 'rgba(250, 173, 20, 1)'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: '库存数量'
                        }
                    }
                }
            }
        });
    }

    // 能耗图表
    const energyCtx = document.getElementById('energy-chart');
    if (energyCtx) {
        charts.energy = new Chart(energyCtx, {
            type: 'doughnut',
            data: {
                labels: ['电力', '水资源', '燃气'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: [
                        'rgba(22, 93, 255, 0.7)',
                        'rgba(54, 207, 201, 0.7)',
                        'rgba(250, 173, 20, 0.7)'
                    ],
                    borderColor: [
                        'rgba(22, 93, 255, 1)',
                        'rgba(54, 207, 201, 1)',
                        'rgba(250, 173, 20, 1)'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                    }
                },
                cutout: '60%'
            }
        });
    }

    // 安全评分图表
    const safetyCtx = document.getElementById('safety-chart');
    if (safetyCtx) {
        charts.safety = new Chart(safetyCtx, {
            type: 'radar',
            data: {
                labels: [],
                datasets: [{
                    label: '安全评分',
                    data: [],
                    backgroundColor: 'rgba(82, 196, 26, 0.2)',
                    borderColor: 'rgba(82, 196, 26, 1)',
                    pointBackgroundColor: 'rgba(82, 196, 26, 1)',
                    pointBorderColor: '#fff',
                    pointHoverBackgroundColor: '#fff',
                    pointHoverBorderColor: 'rgba(82, 196, 26, 1)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    r: {
                        angleLines: {
                            display: true
                        },
                        suggestedMin: 70,
                        suggestedMax: 100
                    }
                }
            }
        });
    }

    // 温度预测图表
    const tempCtx = document.getElementById('temperature-forecast-chart');
    if (tempCtx) {
        charts.temperature = new Chart(tempCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '历史数据',
                        data: [],
                        borderColor: 'rgba(22, 93, 255, 1)',
                        backgroundColor: 'rgba(22, 93, 255, 0.1)',
                        borderWidth: 2,
                        fill: false,
                        tension: 0.1
                    },
                    {
                        label: '预测数据',
                        data: [],
                        borderColor: 'rgba(255, 77, 79, 1)',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        fill: false,
                        tension: 0.1,
                        pointRadius: 3
                    },
                    {
                        label: '正常范围上限',
                        data: [],
                        borderColor: 'rgba(250, 173, 20, 0.7)',
                        borderWidth: 1,
                        borderDash: [3, 3],
                        fill: false,
                        pointRadius: 0
                    },
                    {
                        label: '正常范围下限',
                        data: [],
                        borderColor: 'rgba(250, 173, 20, 0.7)',
                        borderWidth: 1,
                        borderDash: [3, 3],
                        fill: false,
                        pointRadius: 0
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: '时间'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: '温度 (°C)'
                        }
                    }
                }
            }
        });
    }

    // 压力预测图表
    const pressureCtx = document.getElementById('pressure-forecast-chart');
    if (pressureCtx) {
        charts.pressure = new Chart(pressureCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [
                    {
                        label: '历史数据',
                        data: [],
                        borderColor: 'rgba(22, 93, 255, 1)',
                        backgroundColor: 'rgba(22, 93, 255, 0.1)',
                        borderWidth: 2,
                        fill: false,
                        tension: 0.1
                    },
                    {
                        label: '预测数据',
                        data: [],
                        borderColor: 'rgba(255, 77, 79, 1)',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        fill: false,
                        tension: 0.1,
                        pointRadius: 3
                    },
                    {
                        label: '正常范围上限',
                        data: [],
                        borderColor: 'rgba(250, 173, 20, 0.7)',
                        borderWidth: 1,
                        borderDash: [3, 3],
                        fill: false,
                        pointRadius: 0
                    },
                    {
                        label: '正常范围下限',
                        data: [],
                        borderColor: 'rgba(250, 173, 20, 0.7)',
                        borderWidth: 1,
                        borderDash: [3, 3],
                        fill: false,
                        pointRadius: 0
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: '时间'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: '压力 (Pa)'
                        }
                    }
                }
            }
        });
    }
}

// 加载所有数据
function loadAllData() {
    // 加载产线列表（用于生产进度筛选）
    loadProductionLines();

    // 加载生产数据（默认加载所有产线）
    const selectedLine = document.getElementById('production-line-select')?.value;
    loadProductionData(selectedLine);

    // 加载其他数据
    loadEquipmentData();
    loadQualityData();
    loadMaterialsData();
    loadEnergyData();
    loadSafetyData();
    loadAlertsData();
    loadEquipmentList();

    // 更新最后更新时间
    const now = new Date();
    const lastUpdateElem = document.getElementById('last-update');
    if (lastUpdateElem) {
        lastUpdateElem.textContent = `最后更新: ${now.toLocaleTimeString()}`;
    }
}

// 加载产线列表（用于筛选下拉框）
function loadProductionLines() {
    fetch('/api/production_lines')
        .then(response => {
            if (!response.ok) throw new Error('产线列表加载失败');
            return response.json();
        })
        .then(lines => {
            if (!Array.isArray(lines)) lines = [];

            const select = document.getElementById('production-line-select');
            if (!select) return;

            // 保留当前选中值
            const currentValue = select.value;

            // 添加"所有产线"选项
            select.innerHTML = '<option value="">所有产线</option>';

            // 添加产线选项
            lines.forEach(lineId => {
                const option = document.createElement('option');
                option.value = lineId;
                option.textContent = lineId;
                select.appendChild(option);
            });

            // 恢复选中值
            if (currentValue) {
                select.value = currentValue;
            }
        })
        .catch(error => console.error('Error loading production lines:', error));
}

// 加载生产数据（支持按产线筛选）
function loadProductionData(lineId = '') {
    // 构建请求URL（带产线筛选参数）
    const url = lineId ? `/api/production?line_id=${encodeURIComponent(lineId)}` : '/api/production';

    fetch(url)
        .then(response => {
            if (!response.ok) throw new Error('生产数据加载失败');
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) data = [];

            // 更新图表标题
            const chartTitle = document.getElementById('production-chart-title');
            if (chartTitle) {
                chartTitle.textContent = `生产进度 - ${lineId || '所有产线'}`;
            }

            // 更新生产进度图表
            if (charts.production) {
                // 按产线分组统计（如果未筛选单条产线）
                const groupedData = {};

                if (!lineId) {
                    // 汇总所有产线数据
                    data.forEach(item => {
                        if (!groupedData[item.line_id]) {
                            groupedData[item.line_id] = {
                                plan: 0,
                                actual: 0
                            };
                        }
                        groupedData[item.line_id].plan += item.plan_quantity || 0;
                        groupedData[item.line_id].actual += item.actual_quantity || 0;
                    });

                    // 准备图表数据
                    const labels = Object.keys(groupedData);
                    const planData = labels.map(line => groupedData[line].plan);
                    const actualData = labels.map(line => groupedData[line].actual);

                    charts.production.data.labels = labels;
                    charts.production.data.datasets[0].data = planData;
                    charts.production.data.datasets[1].data = actualData;
                } else {
                    // 单条产线数据（按时间排序）
                    const sortedData = [...data].sort((a, b) => {
                        return new Date(a.timestamp) - new Date(b.timestamp);
                    });

                    const labels = sortedData.map(item => {
                        const date = new Date(item.timestamp);
                        return `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
                    });
                    const planData = sortedData.map(item => item.plan_quantity || 0);
                    const actualData = sortedData.map(item => item.actual_quantity || 0);

                    charts.production.data.labels = labels;
                    charts.production.data.datasets[0].data = planData;
                    charts.production.data.datasets[1].data = actualData;
                }

                charts.production.update();
            }

            // 计算总体达成率
            const totalPlan = data.reduce((sum, item) => sum + (item.plan_quantity || 0), 0);
            const totalActual = data.reduce((sum, item) => sum + (item.actual_quantity || 0), 0);
            const avgRate = totalPlan > 0 ? (totalActual / totalPlan) * 100 : 0;

            // 更新概览卡片
            const productionRateElem = document.getElementById('production-rate');
            const productionProgressElem = document.getElementById('production-progress');
            if (productionRateElem) {
                productionRateElem.textContent = `${avgRate.toFixed(1)}%`;
            }
            if (productionProgressElem) {
                productionProgressElem.style.width = `${avgRate}%`;

                // 根据达成率设置颜色
                productionProgressElem.classList.remove('bg-primary', 'bg-warning', 'bg-danger');
                if (avgRate < 50) {
                    productionProgressElem.classList.add('bg-danger');
                } else if (avgRate < 70) {
                    productionProgressElem.classList.add('bg-warning');
                } else {
                    productionProgressElem.classList.add('bg-primary');
                }
            }

            // 更新生产详情
            const detailsElem = document.getElementById('production-details');
            if (detailsElem) {
                detailsElem.innerHTML = `
                    <div class="grid grid-cols-2 gap-2 text-sm">
                        <div class="bg-light-1 p-2 rounded">
                            <span class="text-dark-2">总计划产量:</span>
                            <span class="font-medium ml-1">${totalPlan} 件</span>
                        </div>
                        <div class="bg-light-1 p-2 rounded">
                            <span class="text-dark-2">总实际产量:</span>
                            <span class="font-medium ml-1">${totalActual} 件</span>
                        </div>
                    </div>
                `;
            }
        })
        .catch(error => {
            console.error('Error loading production data:', error);
            const detailsElem = document.getElementById('production-details');
            if (detailsElem) {
                detailsElem.innerHTML = '<div class="text-danger text-sm">生产数据加载失败</div>';
            }
        });
}

// 其他数据加载函数保持不变...
function loadEquipmentList() {
    fetch('/api/equipment_list')
        .then(response => {
            if (!response.ok) throw new Error('设备列表加载失败');
            return response.json();
        })
        .then(equipmentIds => {
            if (!Array.isArray(equipmentIds)) equipmentIds = [];

            const select = document.getElementById('equipment-select');
            if (!select) return;

            select.innerHTML = '';
            equipmentIds.forEach(equipId => {
                const option = document.createElement('option');
                option.value = equipId;
                option.textContent = equipId;
                select.appendChild(option);
            });

            // 加载第一个设备的预测数据
            if (equipmentIds.length > 0) {
                loadPredictionData(equipmentIds[0]);
            }
        })
        .catch(error => console.error('Error loading equipment list:', error));
}

function loadPredictionData(equipId) {
    if (!equipId) return;

    fetch(`/api/predictions/${encodeURIComponent(equipId)}`)
        .then(response => {
            if (!response.ok) throw new Error('预测数据加载失败');
            return response.json();
        })
        .then(data => {
            if (typeof data !== 'object' || data === null) data = {};

            // 更新温度预测图表
            if (data.temperature && charts.temperature) {
                updateForecastChart(
                    charts.temperature,
                    data.temperature,
                    document.getElementById('temperature-anomalies'),
                    '温度',
                    '°C'
                );
            }

            // 更新压力预测图表
            if (data.pressure && charts.pressure) {
                updateForecastChart(
                    charts.pressure,
                    data.pressure,
                    document.getElementById('pressure-anomalies'),
                    '压力',
                    'Pa'
                );
            }
        })
        .catch(error => console.error(`Error loading predictions for ${equipId}:`, error));
}

function updateForecastChart(chart, predictionData, anomalyElement, paramName, unit) {
    if (!predictionData || !predictionData.forecast_values || !predictionData.forecast_timestamps) {
        if (anomalyElement) {
            anomalyElement.innerHTML = '<div class="text-dark-2"><i class="fa fa-info-circle mr-1"></i>暂无预测数据</div>';
        }
        return;
    }

    // 准备数据
    const forecastValues = predictionData.forecast_values;
    const forecastTimestamps = predictionData.forecast_timestamps.map(ts => {
        const date = new Date(ts);
        return `${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}`;
    });

    // 正常范围数据
    const normalHigh = Array(forecastValues.length).fill(predictionData.normal_range_high);
    const normalLow = Array(forecastValues.length).fill(predictionData.normal_range_low);

    // 合并历史数据和预测数据
    const historyCount = 5;
    const allValues = [...forecastValues.slice(0, historyCount), ...forecastValues];
    const allTimestamps = [...forecastTimestamps.slice(0, historyCount), ...forecastTimestamps];

    // 分割历史数据和预测数据
    const historyValues = allValues.slice(0, historyCount);
    const predValues = allValues.slice(historyCount);
    const historyLabels = allTimestamps.slice(0, historyCount);
    const predLabels = allTimestamps.slice(historyCount);

    // 更新图表数据
    chart.data.labels = [...historyLabels, ...predLabels];
    chart.data.datasets[0].data = [...historyValues, ...Array(predValues.length).fill(null)];
    chart.data.datasets[1].data = [...Array(historyValues.length).fill(null), ...predValues];
    chart.data.datasets[2].data = [...Array(historyValues.length).fill(null), ...normalHigh];
    chart.data.datasets[3].data = [...Array(historyValues.length).fill(null), ...normalLow];
    chart.update();

    // 更新异常提示
    if (anomalyElement) {
        if (predictionData.anomaly_detected && predictionData.anomaly_indices && predictionData.anomaly_indices.length > 0) {
            let anomalyHtml = `<div class="text-danger"><i class="fa fa-exclamation-circle mr-1"></i>检测到${paramName}异常预测：</div>`;
            predictionData.anomaly_indices.forEach(idx => {
                if (predLabels[idx] !== undefined && predValues[idx] !== undefined) {
                    const time = predLabels[idx];
                    const value = Number.isFinite(predValues[idx]) ? predValues[idx].toFixed(1) : predValues[idx];
                    anomalyHtml += `<div class="ml-4 text-sm">${time}: ${value}${unit}（超出正常范围）</div>`;
                }
            });
            anomalyElement.innerHTML = anomalyHtml;
        } else {
            anomalyElement.innerHTML = `<div class="text-success"><i class="fa fa-check-circle mr-1"></i>${paramName}预测正常，未检测到异常</div>`;
        }
    }
}

function loadEquipmentData() {
    fetch('/api/equipment')
        .then(response => {
            if (!response.ok) throw new Error('设备数据加载失败');
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) data = [];

            const equipmentList = document.getElementById('equipment-status-list');
            if (!equipmentList) return;

            if (data.length === 0) {
                equipmentList.innerHTML = '<div class="p-4 text-center text-dark-2">暂无设备数据</div>';
                updateOeeDisplay(0);
                return;
            }

            // 计算平均OEE
            const oeeValues = data.map(item => item.oee || 0);
            const avgOee = oeeValues.length > 0
                ? (oeeValues.reduce((sum, val) => sum + val, 0) / oeeValues.length)
                : 0;

            updateOeeDisplay(avgOee);

            equipmentList.innerHTML = '';

            data.forEach(item => {
                const equipId = item.equip_id || '未知设备';
                const status = item.status || 'unknown';
                const temperature = item.temperature != null ? item.temperature.toFixed(1) : '--';
                const pressure = item.pressure != null ? item.pressure.toFixed(1) : '--';
                const oee = item.oee != null ? item.oee.toFixed(1) : '0';
                const warning = item.warning || false;
                const warningMsg = item.warning_msg || '';

                // 状态样式映射
                const statusMap = {
                    'running': { class: 'bg-success/10 text-success', text: '运行中' },
                    'stopped': { class: 'bg-danger/10 text-danger', text: '已停机' },
                    'maintenance': { class: 'bg-warning/10 text-warning', text: '维护中' },
                    'unknown': { class: 'bg-dark-2/10 text-dark-2', text: '未知' }
                };
                const statusInfo = statusMap[status] || statusMap['unknown'];

                // 创建设备项
                const equipItem = document.createElement('div');
                equipItem.className = `p-3 bg-light-1 rounded-lg flex justify-between items-center ${warning ? 'border-l-4 border-warning' : ''}`;
                equipItem.innerHTML = `
                    <div>
                        <div class="font-medium">${equipId}</div>
                        <div class="text-sm text-dark-2 mt-1">
                            <span>温度: ${temperature}°C | </span>
                            <span>压力: ${pressure}Pa | </span>
                            <span>OEE: ${oee}%</span>
                        </div>
                        ${warning ? `<div class="text-xs text-warning mt-1"><i class="fa fa-exclamation-circle mr-1"></i>${warningMsg}</div>` : ''}
                    </div>
                    <span class="px-2 py-1 rounded-full text-xs font-medium ${statusInfo.class}">${statusInfo.text}</span>
                `;
                equipmentList.appendChild(equipItem);
            });
        })
        .catch(error => {
            console.error('Error loading equipment data:', error);
            const equipmentList = document.getElementById('equipment-status-list');
            if (equipmentList) {
                equipmentList.innerHTML = '<div class="p-4 text-center text-danger">加载设备数据失败，请检查网络</div>';
            }
            updateOeeDisplay(0);
        });
}

function updateOeeDisplay(avgOee) {
    const oeeAverageElem = document.getElementById('oee-average');
    const oeeProgressElem = document.getElementById('oee-progress');

    if (oeeAverageElem) {
        oeeAverageElem.textContent = `${avgOee.toFixed(1)}%`;
    }

    if (oeeProgressElem) {
        oeeProgressElem.style.width = `${avgOee}%`;

        // 根据OEE值设置颜色
        oeeProgressElem.classList.remove('bg-success', 'bg-warning', 'bg-danger');
        if (avgOee < 60) {
            oeeProgressElem.classList.add('bg-danger');
        } else if (avgOee < 80) {
            oeeProgressElem.classList.add('bg-warning');
        } else {
            oeeProgressElem.classList.add('bg-success');
        }
    }
}

function loadQualityData() {
    fetch('/api/quality')
        .then(response => {
            if (!response.ok) throw new Error('质量数据加载失败');
            return response.json();
        })
        .then(data => {
            if (typeof data !== 'object' || data === null) data = {};

            const lineIds = Object.keys(data);
            const labels = lineIds;
            const passData = [];
            const failData = [];
            let totalPass = 0;
            let totalInspect = 0;

            // 缺陷统计
            let appearanceDefects = 0;
            let sizeDefects = 0;
            let performanceDefects = 0;

            lineIds.forEach(lineId => {
                const item = data[lineId];
                if (!item) return;

                const inspect = item.inspect_quantity || 0;
                const passQty = item.pass_quantity || 0;
                const failQty = inspect - passQty;

                passData.push(passQty);
                failData.push(failQty);

                totalPass += passQty;
                totalInspect += inspect;

                // 解析缺陷类型数据
                if (item.defect_types) {
                    try {
                        const defects = JSON.parse(item.defect_types);
                        appearanceDefects += defects['外观'] || 0;
                        sizeDefects += defects['尺寸'] || 0;
                        performanceDefects += defects['性能'] || 0;
                    } catch (e) {
                        console.error('解析缺陷类型数据失败:', e);
                    }
                }
            });

            // 更新合格率显示
            const passRate = totalInspect > 0 ? (totalPass / totalInspect) * 100 : 0;
            const passRateElem = document.getElementById('pass-rate');
            const passProgressElem = document.getElementById('pass-progress');

            if (passRateElem) {
                passRateElem.textContent = `${passRate.toFixed(1)}%`;
            }

            if (passProgressElem) {
                passProgressElem.style.width = `${passRate}%`;

                // 根据合格率设置颜色
                passProgressElem.classList.remove('bg-warning', 'bg-danger', 'bg-success');
                if (passRate < 85) {
                    passProgressElem.classList.add('bg-danger');
                } else if (passRate < 95) {
                    passProgressElem.classList.add('bg-warning');
                } else {
                    passProgressElem.classList.add('bg-success');
                }
            }

            // 更新缺陷统计显示
            const defectAppearanceElem = document.getElementById('defect-appearance');
            const defectSizeElem = document.getElementById('defect-size');
            const defectPerformanceElem = document.getElementById('defect-performance');

            if (defectAppearanceElem) defectAppearanceElem.textContent = appearanceDefects;
            if (defectSizeElem) defectSizeElem.textContent = sizeDefects;
            if (defectPerformanceElem) defectPerformanceElem.textContent = performanceDefects;

            // 更新质量图表
            if (charts.quality) {
                charts.quality.data.labels = labels;
                charts.quality.data.datasets[0].data = passData;
                charts.quality.data.datasets[1].data = failData;
                charts.quality.update();
            }
        })
        .catch(error => {
            console.error('Error loading quality data:', error);
        });
}

function loadMaterialsData() {
    fetch('/api/materials')
        .then(response => {
            if (!response.ok) throw new Error('物料数据加载失败');
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) data = [];

            const tableBody = document.getElementById('materials-table-body');
            if (tableBody) {
                tableBody.innerHTML = '';
            }

            const materialNames = [];
            const stockData = [];
            const safeStockData = [];

            data.forEach(material => {
                const matId = material.material_id || '未知';
                const matName = material.material_name || '未知物料';
                const stock = material.stock_quantity || 0;
                const safeStock = material.safe_stock || 0;
                const warning = material.warning || false;

                materialNames.push(matName);
                stockData.push(stock);
                safeStockData.push(safeStock);

                // 添加到表格
                if (tableBody) {
                    const row = document.createElement('tr');
                    row.className = warning ? 'bg-danger/5' : '';

                    row.innerHTML = `
                        <td class="px-2 py-2">${matId}</td>
                        <td class="px-2 py-2">${matName}</td>
                        <td class="px-2 py-2">${stock}</td>
                        <td class="px-2 py-2">${safeStock}</td>
                        <td class="px-2 py-2">
                            ${warning ? 
                                '<span class="alert-badge bg-danger/10 text-danger">库存不足</span>' : 
                                '<span class="alert-badge bg-success/10 text-success">正常</span>'
                            }
                        </td>
                    `;
                    tableBody.appendChild(row);
                }
            });

            // 更新物料库存图表
            if (charts.materials) {
                charts.materials.data.labels = materialNames;
                charts.materials.data.datasets[0].data = stockData;
                charts.materials.data.datasets[1].data = safeStockData;
                charts.materials.update();
            }
        })
        .catch(error => {
            console.error('Error loading materials data:', error);
        });
}

function loadEnergyData() {
    fetch('/api/energy')
        .then(response => {
            if (!response.ok) throw new Error('能耗数据加载失败');
            return response.json();
        })
        .then(data => {
            // 计算今日总能耗
            let totalElectricity = 0;
            let totalWater = 0;
            let totalGas = 0;
            let totalCost = 0;

            if (Array.isArray(data.today)) {
                data.today.forEach(item => {
                    totalElectricity += item.electricity || 0;
                    totalWater += item.water || 0;
                    totalGas += item.gas || 0;
                    totalCost += item.total_cost || 0;
                });
            }

            // 计算昨日总能耗（用于比较）
            let yesterdayElectricity = 0;
            if (Array.isArray(data.yesterday)) {
                data.yesterday.forEach(item => {
                    yesterdayElectricity += item.electricity || 0;
                });
            }

            // 计算趋势
            const elecTrend = totalElectricity > 0 && yesterdayElectricity > 0
                ? ((totalElectricity - yesterdayElectricity) / yesterdayElectricity) * 100
                : 0;

            // 更新能耗图表
            if (charts.energy) {
                charts.energy.data.datasets[0].data = [
                    totalElectricity,
                    totalWater,
                    totalGas
                ];
                charts.energy.update();
            }

            // 更新能耗显示
            const electricityValueElem = document.getElementById('electricity-value');
            const electricityTrendElem = document.getElementById('electricity-trend');
            const waterValueElem = document.getElementById('water-value');
            const gasValueElem = document.getElementById('gas-value');
            const energyCostElem = document.getElementById('energy-cost');
            const energyDateElem = document.getElementById('energy-date');

            if (electricityValueElem) {
                electricityValueElem.textContent = `${totalElectricity.toFixed(2)} kWh`;
            }

            if (electricityTrendElem) {
                if (elecTrend !== 0) {
                    const trendClass = elecTrend > 0 ? 'text-danger' : 'text-success';
                    const trendIcon = elecTrend > 0 ? 'fa-arrow-up' : 'fa-arrow-down';
                    electricityTrendElem.innerHTML = `<span class="${trendClass}"><i class="fa ${trendIcon}"></i>${Math.abs(elecTrend).toFixed(1)}%</span>`;
                } else {
                    electricityTrendElem.textContent = '';
                }
            }

            if (waterValueElem) {
                waterValueElem.textContent = `${totalWater.toFixed(2)} m³`;
            }

            if (gasValueElem) {
                gasValueElem.textContent = `${totalGas.toFixed(2)} m³`;
            }

            if (energyCostElem) {
                energyCostElem.textContent = `¥${totalCost.toFixed(2)}`;
            }

            if (energyDateElem) {
                const today = new Date();
                energyDateElem.textContent = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`;
            }
        })
        .catch(error => {
            console.error('Error loading energy data:', error);
        });
}

function loadSafetyData() {
    fetch('/api/safety')
        .then(response => {
            if (!response.ok) throw new Error('安全数据加载失败');
            return response.json();
        })
        .then(data => {
            if (typeof data !== 'object' || data === null) data = {};

            const areas = Object.keys(data);
            const labels = [];
            const scores = [];

            const areasContainer = document.getElementById('safety-areas');
            const alertsContainer = document.getElementById('safety-alerts');

            if (areasContainer) areasContainer.innerHTML = '';
            if (alertsContainer) alertsContainer.innerHTML = '';

            let hasAlerts = false;

            areas.forEach(area => {
                const item = data[area];
                if (!item) return;

                labels.push(area);
                scores.push(item.score || 0);

                // 添加到区域安全评分列表
                if (areasContainer) {
                    const scoreBarWidth = Math.min(100, Math.max(0, item.score || 0));

                    // 评分颜色
                    let scoreColor = 'bg-success';
                    if (item.score < 80) {
                        scoreColor = 'bg-danger';
                    } else if (item.score < 90) {
                        scoreColor = 'bg-warning';
                    }

                    const areaElem = document.createElement('div');
                    areaElem.className = 'flex items-center justify-between';
                    areaElem.innerHTML = `
                        <span>${area}</span>
                        <div class="flex items-center">
                            <span class="w-8 text-right mr-2">${item.score || 0}</span>
                            <div class="w-24 bg-light-1 rounded-full h-1.5">
                                <div class="${scoreColor} h-1.5 rounded-full" style="width: ${scoreBarWidth}%"></div>
                            </div>
                        </div>
                    `;
                    areasContainer.appendChild(areaElem);
                }

                // 添加安全预警
                if (item.warning && item.warning_msg && alertsContainer) {
                    hasAlerts = true;
                    const alertElem = document.createElement('div');
                    alertElem.className = 'text-sm text-danger';
                    alertElem.innerHTML = `<i class="fa fa-exclamation-circle mr-1"></i>${area}: ${item.warning_msg}`;
                    alertsContainer.appendChild(alertElem);
                }
            });

            // 如果没有安全预警
            if (alertsContainer && !hasAlerts) {
                alertsContainer.innerHTML = '<div class="text-sm text-success"><i class="fa fa-check-circle mr-1"></i>暂无安全预警</div>';
            }

            // 更新安全图表
            if (charts.safety) {
                charts.safety.data.labels = labels;
                charts.safety.data.datasets[0].data = scores;
                charts.safety.update();
            }
        })
        .catch(error => {
            console.error('Error loading safety data:', error);
        });
}

function loadAlertsData() {
    // 获取当前筛选条件
    const typeFilter = document.getElementById('alert-type-filter')?.value || '';
    const severityFilter = document.getElementById('alert-severity-filter')?.value || '';
    const timeFilter = document.getElementById('alert-time-filter')?.value || 'today';
    const statusFilter = document.getElementById('alert-status-filter')?.value || '';

    // 构建筛选URL
    const params = new URLSearchParams();
    if (typeFilter) params.append('type', typeFilter);
    if (severityFilter) params.append('severity', severityFilter);
    if (timeFilter) params.append('time', timeFilter);
    if (statusFilter) params.append('status', statusFilter);

    const url = `/api/alerts?${params.toString()}`;

    fetch(url)
        .then(response => {
            if (!response.ok) throw new Error('预警数据加载失败');
            return response.json();
        })
        .then(data => {
            if (!Array.isArray(data)) data = [];

            const tableBody = document.getElementById('alerts-table-body');
            const alertList = document.getElementById('alert-list');
            const alertCountElem = document.getElementById('alert-count');
            const activeAlertsElem = document.getElementById('active-alerts');
            const criticalAlertsElem = document.getElementById('critical-alerts');
            const warningAlertsElem = document.getElementById('warning-alerts');

            // 清空表格
            if (tableBody) tableBody.innerHTML = '';
            if (alertList) alertList.innerHTML = '';

            // 统计预警数量
            let totalActive = 0;
            let totalCritical = 0;
            let totalWarning = 0;

            // 预警类型映射
            const alertTypeMap = {
                'production': { text: '生产预警', class: 'bg-blue-100 text-blue-800' },
                'equipment': { text: '设备预警', class: 'bg-purple-100 text-purple-800' },
                'quality': { text: '质量预警', class: 'bg-yellow-100 text-yellow-800' },
                'material': { text: '物料预警', class: 'bg-green-100 text-green-800' },
                'energy': { text: '能耗预警', class: 'bg-orange-100 text-orange-800' },
                'safety': { text: '安全预警', class: 'bg-red-100 text-red-800' }
            };

            // 预警状态映射
            const statusMap = {
                'new': { text: '新预警', class: 'bg-danger/10 text-danger' },
                'processing': { text: '处理中', class: 'bg-warning/10 text-warning' },
                'resolved': { text: '已解决', class: 'bg-success/10 text-success' }
            };

            // 预警级别映射
            const severityMap = {
                'critical': { text: '紧急', class: 'bg-danger/10 text-danger' },
                'warning': { text: '警告', class: 'bg-warning/10 text-warning' }
            };

            data.forEach(alert => {
                // 格式化时间
                const date = new Date(alert.timestamp);
                const formattedTime = `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;

                // 获取类型信息
                const typeInfo = alertTypeMap[alert.alert_type] ||
                    { text: alert.alert_type || '未知', class: 'bg-gray-100 text-gray-800' };

                // 获取状态信息
                const statusInfo = statusMap[alert.status] ||
                    { text: alert.status || '未知', class: 'bg-gray-100 text-gray-800' };

                // 获取级别信息
                const severityInfo = severityMap[alert.severity] ||
                    { text: alert.severity || '未知', class: 'bg-gray-100 text-gray-800' };

                // 统计预警
                if (alert.status !== 'resolved') {
                    totalActive++;
                    if (alert.severity === 'critical') {
                        totalCritical++;
                    } else {
                        totalWarning++;
                    }
                }

                // 添加到预警表格
                if (tableBody) {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td class="px-4 py-3">
                            <span class="alert-badge ${typeInfo.class}">${typeInfo.text}</span>
                        </td>
                        <td class="px-4 py-3">
                            <span class="alert-badge ${severityInfo.class}">${severityInfo.text}</span>
                        </td>
                        <td class="px-4 py-3">${alert.message || ''}</td>
                        <td class="px-4 py-3">${alert.location || '-'}</td>
                        <td class="px-4 py-3">${formattedTime}</td>
                        <td class="px-4 py-3">
                            <span class="alert-badge ${statusInfo.class}">${statusInfo.text}</span>
                        </td>
                        <td class="px-4 py-3">
                            ${alert.status === 'new' ? `
                                <button onclick="processAlert(${alert.id})" class="text-xs bg-primary text-white px-2 py-1 rounded hover:bg-primary/90 mr-1">
                                    处理
                                </button>
                            ` : ''}
                            ${alert.status !== 'resolved' ? `
                                <button onclick="resolveAlert(${alert.id})" class="text-xs bg-success text-white px-2 py-1 rounded hover:bg-success/90">
                                    解决
                                </button>
                            ` : ''}
                        </td>
                    `;
                    tableBody.appendChild(row);
                }

                // 添加到顶部预警下拉框（只显示前5条未解决的预警）
                if (alertList && alert.status !== 'resolved' && alertList.children.length < 5) {
                    const alertItem = document.createElement('div');
                    alertItem.className = `p-3 hover:bg-light-1 transition-colors ${alert.severity === 'critical' ? 'border-l-4 border-danger' : ''}`;
                    alertItem.innerHTML = `
                        <div class="flex justify-between">
                            <span class="alert-badge ${typeInfo.class} text-xs">${typeInfo.text}</span>
                            <span class="text-xs text-dark-2">${formattedTime}</span>
                        </div>
                        <p class="mt-1 text-sm">${alert.message || ''}</p>
                        <p class="text-xs text-dark-2 mt-1">位置: ${alert.location || '-'}</p>
                    `;
                    alertList.appendChild(alertItem);
                }
            });

            // 如果没有预警数据
            if (tableBody && data.length === 0) {
                const emptyRow = document.createElement('tr');
                emptyRow.innerHTML = `
                    <td colspan="7" class="px-4 py-8 text-center text-dark-2">
                        没有符合条件的预警数据
                    </td>
                `;
                tableBody.appendChild(emptyRow);
            }

            // 如果预警下拉框没有数据
            if (alertList && alertList.children.length === 0) {
                alertList.innerHTML = '<div class="p-4 text-center text-dark-2">暂无预警信息</div>';
            }

            // 更新预警数量显示
            if (alertCountElem) alertCountElem.textContent = totalActive;
            if (activeAlertsElem) activeAlertsElem.textContent = totalActive;
            if (criticalAlertsElem) criticalAlertsElem.textContent = `${totalCritical} 个紧急`;
            if (warningAlertsElem) warningAlertsElem.textContent = `${totalWarning} 个警告`;
        })
        .catch(error => {
            console.error('Error loading alerts data:', error);
            const tableBody = document.getElementById('alerts-table-body');
            if (tableBody) {
                tableBody.innerHTML = `
                    <tr>
                        <td colspan="7" class="px-4 py-8 text-center text-danger">
                            加载预警数据失败，请稍后重试
                        </td>
                    </tr>
                `;
            }
        });
}

function filterAlerts() {
    loadAlertsData();
}

function resetFilters() {
    const filterSelects = [
        'alert-type-filter',
        'alert-severity-filter',
        'alert-time-filter',
        'alert-status-filter'
    ];

    filterSelects.forEach(id => {
        const elem = document.getElementById(id);
        if (elem) elem.value = '';
    });

    loadAlertsData();
}

function processAlert(alertId) {
    if (!confirm('确定要标记此预警为"处理中"吗？')) {
        return;
    }

    fetch(`/api/alerts/${alertId}/process`, { method: 'POST' })
        .then(response => {
            if (!response.ok) throw new Error('更新预警状态失败');
            loadAlertsData();
        })
        .catch(error => {
            console.error('Error processing alert:', error);
            alert('更新预警状态失败，请重试');
        });
}

function resolveAlert(alertId) {
    if (!confirm('确定要标记此预警为"已解决"吗？')) {
        return;
    }

    fetch(`/api/alerts/${alertId}/resolve`, { method: 'POST' })
        .then(response => {
            if (!response.ok) throw new Error('更新预警状态失败');
            loadAlertsData();
        })
        .catch(error => {
            console.error('Error resolving alert:', error);
            alert('更新预警状态失败，请重试');
        });
}
