EQUIPMENT_IDS = ["EQ001", "EQ002", "EQ003", "EQ004", "EQ005", "EQ006"]
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, UTC
import enum

db = SQLAlchemy()


class EquipmentStatus(enum.Enum):
    RUNNING = "running"
    STOPPED = "stopped"
    MAINTENANCE = "maintenance"


class AlertSeverity(enum.Enum):
    CRITICAL = "critical"
    WARNING = "warning"


class AlertType(enum.Enum):
    PRODUCTION = "production"
    EQUIPMENT = "equipment"
    QUALITY = "quality"
    MATERIAL = "material"
    ENERGY = "energy"
    SAFETY = "safety"
    PREDICTION = "prediction"  # 新增：预测性预警


class AlertStatus(enum.Enum):
    NEW = "new"
    HANDLED = "handled"
    RESOLVED = "resolved"


class ProductionData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    line_id = db.Column(db.String(50), nullable=False)
    plan_quantity = db.Column(db.Integer, nullable=False)
    actual_quantity = db.Column(db.Integer, nullable=False)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'line_id': self.line_id,
            'plan_quantity': self.plan_quantity,
            'actual_quantity': self.actual_quantity,
            'timestamp': self.timestamp.isoformat()
        }


class EquipmentData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    equip_id = db.Column(db.String(50), nullable=False)
    status = db.Column(db.Enum(EquipmentStatus), default=EquipmentStatus.RUNNING, nullable=False)
    temperature = db.Column(db.Float, nullable=False)
    pressure = db.Column(db.Float, nullable=False)
    oee = db.Column(db.Float, nullable=False)  # 设备综合效率
    warning = db.Column(db.Boolean, default=False)
    warning_msg = db.Column(db.String(200))
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "equip_id": self.equip_id,
            "status": self.status,
            "temperature": self.temperature,
            "pressure": self.pressure,
            "oee": self.oee,
            "warning": self.warning,
            "warning_msg": self.warning_msg or "",  # 处理None值
            "timestamp": self.timestamp.isoformat() if self.timestamp else None
        }


class EquipmentParameterHistory(db.Model):
    """设备参数历史记录，用于时序预测"""
    id = db.Column(db.Integer, primary_key=True)
    equip_id = db.Column(db.String(50), nullable=False)
    parameter_type = db.Column(db.String(20), nullable=False)  # "temperature" 或 "pressure"
    value = db.Column(db.Float, nullable=False)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'equip_id': self.equip_id,
            'parameter_type': self.parameter_type,
            'value': self.value,
            'timestamp': self.timestamp.isoformat()
        }


class QualityData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    batch_id = db.Column(db.String(50), nullable=False)
    pass_quantity = db.Column(db.Integer, nullable=False)
    fail_quantity = db.Column(db.Integer, nullable=False)
    defect_types = db.Column(db.String(500))  # 存储JSON字符串
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'batch_id': self.batch_id,
            'pass_quantity': self.pass_quantity,
            'fail_quantity': self.fail_quantity,
            'defect_types': self.defect_types,
            'timestamp': self.timestamp.isoformat()
        }


class MaterialData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    material_id = db.Column(db.String(50), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    current_stock = db.Column(db.Integer, nullable=False)
    safety_stock = db.Column(db.Integer, nullable=False)
    warning = db.Column(db.Boolean, default=False)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), onupdate=lambda: datetime.now(UTC),
                          nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'material_id': self.material_id,
            'name': self.name,
            'current_stock': self.current_stock,
            'safety_stock': self.safety_stock,
            'warning': self.warning,
            'timestamp': self.timestamp.isoformat()
        }


class EnergyData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    electricity = db.Column(db.Float, nullable=False)  # 电力消耗 kWh
    water = db.Column(db.Float, nullable=False)  # 水资源消耗 m³
    gas = db.Column(db.Float, nullable=False)  # 燃气消耗 m³
    energy_cost = db.Column(db.Float, nullable=False)  # 能耗成本
    deviation = db.Column(db.Float, nullable=False)  # 与基准的偏差百分比
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'electricity': self.electricity,
            'water': self.water,
            'gas': self.gas,
            'energy_cost': self.energy_cost,
            'deviation': self.deviation,
            'timestamp': self.timestamp.isoformat()
        }


class SafetyData(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    area = db.Column(db.String(100), nullable=False)
    safety_score = db.Column(db.Integer, nullable=False)  # 安全评分 0-100
    warning = db.Column(db.Boolean, default=False)
    warning_msg = db.Column(db.String(200))
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'area': self.area,
            'safety_score': self.safety_score,
            'warning': self.warning,
            'warning_msg': self.warning_msg,
            'timestamp': self.timestamp.isoformat()
        }


class Alert(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    alert_type = db.Column(db.Enum(AlertType), nullable=False)
    severity = db.Column(db.Enum(AlertSeverity), nullable=False)
    message = db.Column(db.String(500), nullable=False)
    location = db.Column(db.String(100), nullable=False)
    status = db.Column(db.Enum(AlertStatus), default=AlertStatus.NEW, nullable=False)
    handler = db.Column(db.String(100))  # 处理人
    handle_time = db.Column(db.DateTime)  # 处理时间
    resolve_time = db.Column(db.DateTime)  # 解决时间
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)
    expires_at = db.Column(db.DateTime)  # 预测预警的过期时间

    def to_dict(self):
        return {
            'id': self.id,
            'alert_type': self.alert_type.value,
            'severity': self.severity.value,
            'message': self.message,
            'location': self.location,
            'status': self.status.value,
            'handler': self.handler,
            'handle_time': self.handle_time.isoformat() if self.handle_time else None,
            'resolve_time': self.resolve_time.isoformat() if self.resolve_time else None,
            'timestamp': self.timestamp.isoformat(),
            'expires_at': self.expires_at.isoformat() if self.expires_at else None
        }


class PredictionResult(db.Model):
    """存储预测结果"""
    id = db.Column(db.Integer, primary_key=True)
    equip_id = db.Column(db.String(50), nullable=False)
    parameter_type = db.Column(db.String(20), nullable=False)  # "temperature" 或 "pressure"
    forecast_values = db.Column(db.String(1000), nullable=False)  # 存储预测值数组
    forecast_timestamps = db.Column(db.String(1000), nullable=False)  # 存储预测时间戳
    anomaly_detected = db.Column(db.Boolean, default=False)
    anomaly_indices = db.Column(db.String(200))  # 异常点索引
    normal_range_low = db.Column(db.Float, nullable=False)  # 正常范围下限
    normal_range_high = db.Column(db.Float, nullable=False)  # 正常范围上限
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(UTC), nullable=False)

    def to_dict(self):
        import json
        return {
            'id': self.id,
            'equip_id': self.equip_id,
            'parameter_type': self.parameter_type,
            'forecast_values': json.loads(self.forecast_values),
            'forecast_timestamps': json.loads(self.forecast_timestamps),
            'anomaly_detected': self.anomaly_detected,
            'anomaly_indices': json.loads(self.anomaly_indices) if self.anomaly_indices else [],
            'normal_range_low': self.normal_range_low,
            'normal_range_high': self.normal_range_high,
            'created_at': self.created_at.isoformat()
        }
