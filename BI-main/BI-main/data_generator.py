import random
from datetime import datetime, UTC, timedelta
from models import db, ProductionData, EquipmentData, QualityData, MaterialData, EnergyData, SafetyData, Alert, \
    EquipmentParameterHistory
from models import EquipmentStatus, AlertSeverity, AlertType, AlertStatus

# 生产线ID列表
PRODUCTION_LINES = ["L1", "L2", "L3", "L4"]

# 设备ID列表
EQUIPMENT_IDS = ["EQ01", "EQ02", "EQ03", "EQ04", "EQ05", "EQ06"]

# 批次ID前缀
BATCH_PREFIX = "B"

# 物料信息
MATERIALS = [
    {"id": "M01", "name": "原材料A", "safety_stock": 500},
    {"id": "M02", "name": "原材料B", "safety_stock": 300},
    {"id": "M03", "name": "半成品C", "safety_stock": 200},
    {"id": "M04", "name": "辅料D", "safety_stock": 100},
    {"id": "M05", "name": "包装材料", "safety_stock": 150}
]

# 生产区域
SAFETY_AREAS = ["冲压车间", "焊接车间", "装配车间", "质检区", "仓储区"]


def generate_production_data():
    """生成生产数据"""
    production_data = []
    for line in PRODUCTION_LINES:
        # 每条生产线的计划产量
        plan_qty = random.randint(500, 1000)
        # 实际产量在计划产量的70%-100%之间
        actual_qty = random.randint(int(plan_qty * 0.7), plan_qty)

        data = ProductionData(
            line_id=line,
            plan_quantity=plan_qty,
            actual_quantity=actual_qty
        )
        production_data.append(data)

        # 生成生产预警（如果达成率过低）
        completion_rate = actual_qty / plan_qty
        if completion_rate < 0.8:
            alert = Alert(
                alert_type=AlertType.PRODUCTION,
                severity=AlertSeverity.WARNING if completion_rate > 0.7 else AlertSeverity.CRITICAL,
                message=f"生产线{line}计划达成率低：{completion_rate:.1%}",
                location=line
            )
            db.session.add(alert)

    db.session.add_all(production_data)
    return production_data


def generate_equipment_data():
    """生成设备数据"""
    equipment_data = []
    param_history = []

    for equip_id in EQUIPMENT_IDS:
        # 随机设备状态
        status_rand = random.random()
        if status_rand < 0.7:
            status = EquipmentStatus.RUNNING
        elif status_rand < 0.85:
            status = EquipmentStatus.MAINTENANCE
        else:
            status = EquipmentStatus.STOPPED

        # 基于状态生成参数
        if status == EquipmentStatus.RUNNING:
            # 运行中设备参数在正常范围内波动
            temperature = round(random.uniform(80, 100), 1)
            pressure = round(random.uniform(500, 700), 1)
            oee = round(random.uniform(60, 90), 1)
        elif status == EquipmentStatus.MAINTENANCE:
            # 维护中设备参数较低
            temperature = round(random.uniform(50, 70), 1)
            pressure = round(random.uniform(300, 450), 1)
            oee = round(random.uniform(0, 30), 1)
        else:  # STOPPED
            # 停机设备参数最低
            temperature = round(random.uniform(30, 50), 1)
            pressure = round(random.uniform(100, 250), 1)
            oee = 0

        # 判断是否需要预警
        warning = False
        warning_msg = ""
        if status == EquipmentStatus.RUNNING:
            if temperature > 95:
                warning = True
                warning_msg = f"温度过高: {temperature}°C"
            elif pressure > 680:
                warning = True
                warning_msg = f"压力过高: {pressure}Pa"
            elif oee < 65:
                warning = True
                warning_msg = f"OEE过低: {oee}%"

        # 生成设备数据
        data = EquipmentData(
            equip_id=equip_id,
            status=status,
            temperature=temperature,
            pressure=pressure,
            oee=oee,
            warning=warning,
            warning_msg=warning_msg
        )
        equipment_data.append(data)

        # 记录参数历史，用于预测
        temp_history = EquipmentParameterHistory(
            equip_id=equip_id,
            parameter_type="temperature",
            value=temperature
        )
        pressure_history = EquipmentParameterHistory(
            equip_id=equip_id,
            parameter_type="pressure",
            value=pressure
        )
        param_history.append(temp_history)
        param_history.append(pressure_history)

        # 生成设备预警
        if warning:
            alert = Alert(
                alert_type=AlertType.EQUIPMENT,
                severity=AlertSeverity.CRITICAL if temperature > 98 or pressure > 690 else AlertSeverity.WARNING,
                message=warning_msg,
                location=equip_id
            )
            db.session.add(alert)
        elif status == EquipmentStatus.STOPPED:
            alert = Alert(
                alert_type=AlertType.EQUIPMENT,
                severity=AlertSeverity.CRITICAL,
                message=f"设备{equip_id}已停机",
                location=equip_id
            )
            db.session.add(alert)

    db.session.add_all(equipment_data)
    db.session.add_all(param_history)
    return equipment_data


def generate_quality_data():
    """生成质量数据"""
    quality_data = []
    # 生成最近5个批次的数据
    for i in range(5):
        batch_id = f"{BATCH_PREFIX}{datetime.now(UTC).strftime('%Y%m%d')}{i + 1:02d}"
        total_qty = random.randint(200, 500)
        # 不合格率在1%-8%之间
        fail_rate = random.uniform(0.01, 0.08)
        fail_qty = int(total_qty * fail_rate)
        pass_qty = total_qty - fail_qty

        # 生成缺陷类型分布
        max_defects = max(0, fail_qty)
        defect_types = {}

        if max_defects > 0:
            # 先随机分配外观不良数量
            defect_types["外观不良"] = random.randint(0, max_defects)
            remaining = max_defects - defect_types["外观不良"]

            if remaining > 0:
                # 再分配尺寸超差数量
                defect_types["尺寸超差"] = random.randint(0, remaining)
                remaining -= defect_types["尺寸超差"]

            # 剩下的都归为性能不达标
            defect_types["性能不达标"] = remaining
        else:
            defect_types = {"外观不良": 0, "尺寸超差": 0, "性能不达标": 0}

        # 转换为字符串存储
        defect_str = str(defect_types)

        data = QualityData(
            batch_id=batch_id,
            pass_quantity=pass_qty,
            fail_quantity=fail_qty,
            defect_types=defect_str
        )
        quality_data.append(data)

        # 生成质量预警
        if fail_rate > 0.05:
            alert = Alert(
                alert_type=AlertType.QUALITY,
                severity=AlertSeverity.CRITICAL if fail_rate > 0.07 else AlertSeverity.WARNING,
                message=f"批次{batch_id}不合格率过高：{fail_rate:.1%}",
                location=batch_id
            )
            db.session.add(alert)

    db.session.add_all(quality_data)
    return quality_data


def generate_material_data():
    """生成物料数据"""
    material_data = []
    for material in MATERIALS:
        # 当前库存围绕安全库存上下波动
        stock_fluctuation = random.uniform(0.5, 1.5)
        current_stock = int(material["safety_stock"] * stock_fluctuation)

        # 判断是否库存不足
        warning = current_stock < material["safety_stock"] * 0.7

        # 检查是否已存在该物料数据
        existing = MaterialData.query.filter_by(material_id=material["id"]).first()
        if existing:
            existing.current_stock = current_stock
            existing.warning = warning
            data = existing
        else:
            data = MaterialData(
                material_id=material["id"],
                name=material["name"],
                current_stock=current_stock,
                safety_stock=material["safety_stock"],
                warning=warning
            )
            db.session.add(data)

        material_data.append(data)

        # 生成物料预警
        if warning:
            alert = Alert(
                alert_type=AlertType.MATERIAL,
                severity=AlertSeverity.CRITICAL if current_stock < material[
                    "safety_stock"] * 0.5 else AlertSeverity.WARNING,
                message=f"{material['name']}库存不足：当前{current_stock}，安全库存{material['safety_stock']}",
                location=material["name"]
            )
            db.session.add(alert)

    return material_data


def generate_energy_data():
    """生成能耗数据"""
    # 基础能耗值
    base_electricity = 500.0
    base_water = 150.0
    base_gas = 80.0

    # 随机波动
    elec_fluct = random.uniform(0.8, 1.2)
    water_fluct = random.uniform(0.8, 1.2)
    gas_fluct = random.uniform(0.8, 1.2)

    electricity = round(base_electricity * elec_fluct, 2)
    water = round(base_water * water_fluct, 2)
    gas = round(base_gas * gas_fluct, 2)

    # 计算能耗成本（简单模拟）
    energy_cost = round(electricity * 0.8 + water * 5 + gas * 3, 2)

    # 与基准的偏差百分比
    avg_fluct = (elec_fluct + water_fluct + gas_fluct) / 3
    deviation = round((avg_fluct - 1) * 100, 1)

    data = EnergyData(
        electricity=electricity,
        water=water,
        gas=gas,
        energy_cost=energy_cost,
        deviation=deviation
    )
    db.session.add(data)

    # 生成能耗预警
    if abs(deviation) > 15:
        alert = Alert(
            alert_type=AlertType.ENERGY,
            severity=AlertSeverity.CRITICAL if abs(deviation) > 20 else AlertSeverity.WARNING,
            message=f"能耗异常波动：{deviation:.1%}",
            location="全厂"
        )
        db.session.add(alert)

    return data


def generate_safety_data():
    """生成安全数据"""
    safety_data = []
    for area in SAFETY_AREAS:
        # 安全评分在70-100之间
        score = random.randint(70, 100)

        # 判断是否需要预警
        warning = score < 80
        warning_msg = ""
        if warning:
            safety_issues = [
                "安全防护不到位",
                "员工未按规定佩戴防护装备",
                "消防设施过期",
                "通道堵塞",
                "设备安全隐患"
            ]
            warning_msg = random.choice(safety_issues)

        data = SafetyData(
            area=area,
            safety_score=score,
            warning=warning,
            warning_msg=warning_msg
        )
        safety_data.append(data)

        # 生成安全预警
        if warning:
            alert = Alert(
                alert_type=AlertType.SAFETY,
                severity=AlertSeverity.CRITICAL if score < 75 else AlertSeverity.WARNING,
                message=f"{area}安全评分低：{score}分，问题：{warning_msg}",
                location=area
            )
            db.session.add(alert)

    db.session.add_all(safety_data)
    return safety_data


def generate_historical_data(hours=24, interval_minutes=10):
    """生成历史数据用于预测模型训练"""
    print(f"生成过去{hours}小时的历史数据，间隔{interval_minutes}分钟...")

    now = datetime.now(UTC)
    total_points = int((hours * 60) / interval_minutes)

    for i in range(total_points):
        # 计算该时间点的时间
        point_time = now - timedelta(minutes=interval_minutes * (total_points - i - 1))

        for equip_id in EQUIPMENT_IDS:
            # 生成温度历史数据（加入趋势和随机波动）
            temp_base = 90
            # 添加一些周期性趋势
            hour_factor = (point_time.hour % 12) / 12
            trend_factor = 5 * (hour_factor - 0.5)
            # 添加随机波动
            random_factor = random.uniform(-3, 3)
            temperature = round(temp_base + trend_factor + random_factor, 1)

            # 生成压力历史数据
            pressure_base = 600
            pressure = round(pressure_base + random.uniform(-20, 20), 1)

            # 创建历史记录
            temp_history = EquipmentParameterHistory(
                equip_id=equip_id,
                parameter_type="temperature",
                value=temperature,
                timestamp=point_time
            )
            pressure_history = EquipmentParameterHistory(
                equip_id=equip_id,
                parameter_type="pressure",
                value=pressure,
                timestamp=point_time
            )

            db.session.add(temp_history)
            db.session.add(pressure_history)

    db.session.commit()
    print(f"历史数据生成完成，共{total_points}个时间点")


def clean_old_data(hours=48):
    """清理过旧的数据"""
    cutoff_time = datetime.now(UTC) - timedelta(hours=hours)

    # 删除旧的设备参数历史（保留更多用于预测）
    EquipmentParameterHistory.query.filter(
        EquipmentParameterHistory.timestamp < (datetime.now(UTC) - timedelta(hours=72))
    ).delete()

    # 删除旧的生产数据
    ProductionData.query.filter(ProductionData.timestamp < cutoff_time).delete()

    # 删除旧的设备状态数据
    EquipmentData.query.filter(EquipmentData.timestamp < cutoff_time).delete()

    # 删除已解决且超过24小时的预警
    Alert.query.filter(
        Alert.status == AlertStatus.RESOLVED,
        Alert.resolve_time < (datetime.now(UTC) - timedelta(hours=24))
    ).delete()

    # 删除过期的预测预警
    Alert.query.filter(
        Alert.alert_type == AlertType.PREDICTION,
        Alert.expires_at < datetime.now(UTC)
    ).delete()

    db.session.commit()


def generate_all_data():
    """生成所有类型的数据"""
    print("生成生产数据...")
    generate_production_data()

    print("生成设备数据...")
    generate_equipment_data()

    print("生成质量数据...")
    generate_quality_data()

    print("生成物料数据...")
    generate_material_data()

    print("生成能耗数据...")
    generate_energy_data()

    print("生成安全数据...")
    generate_safety_data()

    print("清理旧数据...")
    clean_old_data()

    db.session.commit()
    print("所有数据生成完成")


if __name__ == "__main__":
    # 如果直接运行此脚本，初始化数据库并生成数据
    from app import app  # 避免循环导入，实际使用时确保app已初始化

    with app.app_context():
        db.create_all()
        # 生成历史数据（仅首次运行时需要）
        # generate_historical_data()
        generate_all_data()
