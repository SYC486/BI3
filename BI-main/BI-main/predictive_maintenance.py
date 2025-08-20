import numpy as np
import pandas as pd
import tensorflow as tf
from tensorflow.keras.models import Sequential, load_model
from tensorflow.keras.layers import LSTM, Dense, Dropout
from tensorflow.keras.callbacks import EarlyStopping
import json
import os
import time
from datetime import datetime, timedelta
import random


class PredictiveMaintenance:
    """设备预测性维护模块，完全独立于主应用"""

    def __init__(self, model_dir, db_session, logger, sequence_length=24, forecast_steps=12):
        self.model_dir = model_dir  # 模型保存目录
        self.db_session = db_session  # 数据库会话
        self.logger = logger  # 日志对象

        # 预测参数
        self.sequence_length = sequence_length  # 历史数据长度（用于预测）
        self.forecast_steps = forecast_steps  # 预测未来步数

        # 设备参数范围（实际应用中可从数据库获取）
        self.equipment_params = {
            "EQP-001": {"temperature": (45, 55), "pressure": (90, 110)},
            "EQP-002": {"temperature": (35, 45), "pressure": (70, 90)},
            "EQP-003": {"temperature": (40, 60), "pressure": (85, 105)},
            "EQP-004": {"temperature": (50, 70), "pressure": (100, 120)},
            "EQP-005": {"temperature": (30, 50), "pressure": (60, 80)},
            "EQP-006": {"temperature": (42, 58), "pressure": (80, 100)}
        }

        # 模型缓存（避免频繁加载）
        self.models = {}

        # 上次训练时间（用于控制训练频率）
        self.last_training_time = {}

    def _create_model(self, input_shape):
        """创建LSTM模型"""
        model = Sequential([
            LSTM(64, input_shape=input_shape, return_sequences=True),
            Dropout(0.2),
            LSTM(32, return_sequences=False),
            Dropout(0.2),
            Dense(16, activation='relu'),
            Dense(self.forecast_steps)  # 预测未来n步
        ])

        model.compile(optimizer='adam', loss='mse')
        return model

    def _load_or_create_model(self, equip_id, param_type):
        """加载已存在的模型或创建新模型"""
        model_key = f"{equip_id}_{param_type}"

        # 检查缓存
        if model_key in self.models:
            return self.models[model_key]

        # 检查文件系统
        model_path = os.path.join(self.model_dir, f"{model_key}_model.h5")
        if os.path.exists(model_path):
            try:
                model = load_model(model_path)
                self.models[model_key] = model
                self.logger.info(f"加载模型: {model_path}")
                return model
            except Exception as e:
                self.logger.error(f"模型加载失败，将创建新模型: {str(e)}")

        # 创建新模型
        model = self._create_model((self.sequence_length, 1))
        self.models[model_key] = model
        return model

    def _save_model(self, equip_id, param_type, model):
        """保存模型到文件系统"""
        try:
            model_key = f"{equip_id}_{param_type}"
            model_path = os.path.join(self.model_dir, f"{model_key}_model.h5")
            model.save(model_path)
            self.logger.info(f"模型已保存: {model_path}")
        except Exception as e:
            self.logger.error(f"模型保存失败: {str(e)}")

    def _prepare_data(self, equip_id, param_type):
        """准备训练数据"""
        try:
            # 从数据库导入EquipmentData模型（避免循环导入）
            from app import EquipmentData

            # 获取过去7天的数据
            seven_days_ago = datetime.now() - timedelta(days=7)
            data = self.db_session.query(EquipmentData).filter(
                EquipmentData.equip_id == equip_id,
                EquipmentData.timestamp >= seven_days_ago,
                getattr(EquipmentData, param_type) is not None
            ).order_by(EquipmentData.timestamp).all()

            if len(data) < self.sequence_length + self.forecast_steps:
                self.logger.warning(f"数据不足，无法训练 {equip_id} 的 {param_type} 模型")
                return None, None

            # 提取参数数据
            values = [getattr(item, param_type) for item in data]

            # 归一化
            values = np.array(values).reshape(-1, 1)
            mean = np.mean(values)
            std = np.std(values) if np.std(values) > 0 else 1
            normalized = (values - mean) / std

            # 创建序列
            X, y = [], []
            for i in range(len(normalized) - self.sequence_length - self.forecast_steps + 1):
                X.append(normalized[i:i + self.sequence_length])
                y.append(normalized[i + self.sequence_length:i + self.sequence_length + self.forecast_steps].flatten())

            return np.array(X), np.array(y), mean, std
        except Exception as e:
            self.logger.error(f"数据准备失败: {str(e)}")
            return None, None, None, None

    def train_model(self, equip_id, param_type):
        """训练指定设备的指定参数模型"""
        try:
            # 检查设备和参数是否有效
            if equip_id not in self.equipment_params or param_type not in self.equipment_params[equip_id]:
                self.logger.error(f"无效的设备或参数: {equip_id} {param_type}")
                return False

            # 准备数据
            X, y, mean, std = self._prepare_data(equip_id, param_type)
            if X is None or y is None:
                return False

            # 创建/加载模型
            model = self._load_or_create_model(equip_id, param_type)

            # 划分训练集和验证集
            split_idx = int(0.8 * len(X))
            X_train, X_val = X[:split_idx], X[split_idx:]
            y_train, y_val = y[:split_idx], y[split_idx:]

            # 训练模型
            early_stop = EarlyStopping(monitor='val_loss', patience=5, restore_best_weights=True)
            history = model.fit(
                X_train, y_train,
                validation_data=(X_val, y_val),
                epochs=50,
                batch_size=32,
                callbacks=[early_stop],
                verbose=0
            )

            # 保存模型和标准化参数
            self._save_model(equip_id, param_type, model)

            # 保存均值和标准差
            norm_params = {
                'mean': float(mean),
                'std': float(std)
            }
            with open(os.path.join(self.model_dir, f"{equip_id}_{param_type}_norm.json"), 'w') as f:
                json.dump(norm_params, f)

            self.logger.info(
                f"{equip_id} 的 {param_type} 模型训练完成，验证损失: {min(history.history['val_loss']):.4f}")
            self.last_training_time[f"{equip_id}_{param_type}"] = time.time()
            return True
        except Exception as e:
            self.logger.error(f"模型训练失败: {str(e)}")
            return False

    def auto_train(self, interval=86400):
        """自动训练所有模型，每天一次"""
        while True:
            try:
                self.logger.info("开始自动训练预测模型")

                # 遍历所有设备和参数
                for equip_id in self.equipment_params:
                    for param_type in self.equipment_params[equip_id]:
                        model_key = f"{equip_id}_{param_type}"

                        # 检查是否需要训练（首次运行或超过间隔时间）
                        if model_key not in self.last_training_time or \
                                (time.time() - self.last_training_time.get(model_key, 0)) > interval:
                            self.train_model(equip_id, param_type)

                self.logger.info("自动训练完成")
            except Exception as e:
                self.logger.error(f"自动训练失败: {str(e)}")

            # 等待指定间隔时间
            time.sleep(interval)

    def predict(self, equip_id, param_type):
        """预测设备参数"""
        try:
            # 检查设备和参数是否有效
            if equip_id not in self.equipment_params or param_type not in self.equipment_params[equip_id]:
                self.logger.error(f"无效的设备或参数: {equip_id} {param_type}")
                return None

            # 从数据库导入EquipmentData模型
            from app import EquipmentData

            # 获取最新的历史数据
            data = self.db_session.query(EquipmentData).filter(
                EquipmentData.equip_id == equip_id,
                getattr(EquipmentData, param_type) is not None
            ).order_by(EquipmentData.timestamp.desc()).limit(self.sequence_length).all()

            if len(data) < self.sequence_length:
                self.logger.warning(f"历史数据不足，使用简单预测: {equip_id} {param_type}")
                return self._simple_forecast(data, param_type)

            # 按时间排序
            data = sorted(data, key=lambda x: x.timestamp)

            # 提取参数值
            values = [getattr(item, param_type) for item in data]
            values = np.array(values).reshape(-1, 1)

            # 加载归一化参数
            norm_path = os.path.join(self.model_dir, f"{equip_id}_{param_type}_norm.json")
            if not os.path.exists(norm_path):
                self.logger.warning(f"归一化参数不存在，使用简单预测: {equip_id} {param_type}")
                return self._simple_forecast(data, param_type)

            with open(norm_path, 'r') as f:
                norm_params = json.load(f)
            mean = norm_params['mean']
            std = norm_params['std']

            # 归一化
            normalized = (values - mean) / std
            X = normalized.reshape(1, self.sequence_length, 1)

            # 加载模型并预测
            model = self._load_or_create_model(equip_id, param_type)
            prediction_normalized = model.predict(X, verbose=0)

            # 反归一化
            prediction = (prediction_normalized * std) + mean
            prediction = prediction.flatten().tolist()

            # 生成预测时间戳（每5分钟一个点）
            last_time = data[-1].timestamp
            timestamps = [(last_time + timedelta(minutes=5 * (i + 1))).isoformat()
                          for i in range(self.forecast_steps)]

            return {
                'values': prediction,
                'timestamps': timestamps,
                'method': 'lstm'
            }
        except Exception as e:
            self.logger.error(f"预测失败，使用简单预测: {str(e)}")
            # 从数据库导入EquipmentData模型
            from app import EquipmentData
            data = self.db_session.query(EquipmentData).filter(
                EquipmentData.equip_id == equip_id
            ).order_by(EquipmentData.timestamp.desc()).limit(5).all()
            return self._simple_forecast(data, param_type)

    def _simple_forecast(self, data, param_type):
        """简单预测作为降级方案"""
        if not data:
            # 无数据时使用默认范围
            return {
                'values': [],
                'timestamps': [],
                'method': 'none'
            }

        # 按时间排序
        data = sorted(data, key=lambda x: x.timestamp)

        # 提取参数值
        values = [getattr(item, param_type) for item in data if getattr(item, param_type) is not None]
        if not values:
            return {
                'values': [],
                'timestamps': [],
                'method': 'none'
            }

        # 计算最后几个值的平均值和趋势
        last_value = values[-1]
        trend = 0
        if len(values) >= 2:
            trend = (values[-1] - values[-2]) * 0.3  # 轻微趋势延续

        # 生成预测值（基于最后值+轻微趋势+随机波动）
        prediction = []
        for i in range(self.forecast_steps):
            # 添加小的随机波动
            fluctuation = random.uniform(-last_value * 0.05, last_value * 0.05)
            pred_val = last_value + trend * i + fluctuation
            prediction.append(round(pred_val, 1))

        # 生成预测时间戳
        last_time = data[-1].timestamp
        timestamps = [(last_time + timedelta(minutes=5 * (i + 1))).isoformat()
                      for i in range(self.forecast_steps)]

        return {
            'values': prediction,
            'timestamps': timestamps,
            'method': 'simple'
        }

    def detect_anomalies(self, equip_id, param_type, predicted_values):
        """检测预测值中的异常"""
        if equip_id not in self.equipment_params or param_type not in self.equipment_params[equip_id]:
            return False, []

        # 获取正常范围
        normal_low, normal_high = self.equipment_params[equip_id][param_type]

        # 检测异常点（超出正常范围）
        anomaly_indices = []
        for i, value in enumerate(predicted_values):
            if value < normal_low * 0.9 or value > normal_high * 1.1:  # 10%缓冲
                anomaly_indices.append(i)

        return len(anomaly_indices) > 0, anomaly_indices, normal_low, normal_high

    def generate_predictions(self):
        """为所有设备生成预测并保存到数据库"""
        try:
            # 从数据库导入模型（避免循环导入）
            from app import PredictionData, Alert

            # 为每个设备生成温度和压力预测
            for equip_id in self.equipment_params:
                for param_type in ['temperature', 'pressure']:
                    # 获取预测
                    prediction = self.predict(equip_id, param_type)
                    if not prediction or not prediction['values']:
                        continue

                    # 检测异常
                    has_anomaly, anomaly_indices, normal_low, normal_high = self.detect_anomalies(
                        equip_id, param_type, prediction['values']
                    )

                    # 保存预测数据
                    pred_data = PredictionData(
                        equip_id=equip_id,
                        param_type=param_type,
                        forecast_values=json.dumps(prediction['values']),
                        forecast_timestamps=json.dumps(prediction['timestamps']),
                        normal_range_low=normal_low,
                        normal_range_high=normal_high,
                        anomaly_detected=has_anomaly,
                        anomaly_indices=json.dumps(anomaly_indices) if anomaly_indices else None
                    )
                    self.db_session.add(pred_data)

                    # 如果有严重异常，创建预警
                    if has_anomaly:
                        # 计算异常程度
                        anomaly_values = [prediction['values'][i] for i in anomaly_indices]
                        max_deviation = max([
                            abs(val - normal_high) / normal_high if val > normal_high else
                            abs(normal_low - val) / normal_low
                            for val in anomaly_values
                        ])

                        # 根据异常程度确定预警级别
                        severity = 'critical' if max_deviation > 0.2 else 'warning'
                        param_text = "温度" if param_type == 'temperature' else "压力"

                        # 创建预警
                        alert = Alert(
                            alert_type='prediction',
                            severity=severity,
                            message=f"预测{param_text}异常，未来将有{len(anomaly_indices)}个点超出正常范围",
                            location=equip_id
                        )
                        self.db_session.add(alert)

                        self.logger.info(f"为 {equip_id} 的 {param_type} 创建预测预警，级别: {severity}")

            # 提交事务
            self.db_session.commit()
            return True
        except Exception as e:
            self.logger.error(f"生成预测数据失败: {str(e)}")
            self.db_session.rollback()
            return False

    def get_latest_predictions(self, equip_id):
        """获取指定设备的最新预测数据"""
        try:
            # 从数据库导入模型
            from app import PredictionData

            result = {}

            # 获取温度预测
            temp_pred = PredictionData.query.filter_by(
                equip_id=equip_id,
                param_type='temperature'
            ).order_by(PredictionData.timestamp.desc()).first()

            # 获取压力预测
            pressure_pred = PredictionData.query.filter_by(
                equip_id=equip_id,
                param_type='pressure'
            ).order_by(PredictionData.timestamp.desc()).first()

            if temp_pred:
                result['temperature'] = temp_pred.to_dict()
            if pressure_pred:
                result['pressure'] = pressure_pred.to_dict()

            return result
        except Exception as e:
            self.logger.error(f"获取最新预测数据失败: {str(e)}")
            return {}
