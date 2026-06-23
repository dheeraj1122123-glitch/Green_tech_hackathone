/**
 * EcoWatch - IoT Smart Dustbin Microcontroller Firmware
 * Target Board: ESP32 Dev Module
 * Sensors: HC-SR04 (Ultrasonic), MQ-135 (Gas), DHT11 (Temp/Humid), PIR (Motion)
 * Actuators: SG90 Servo (Automatic Lid)
 */

#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <DHT.h>

// --- Wi-Fi & WebSocket Configuration ---
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* ws_host = "192.168.1.100";  // Replace with your FastAPI local backend IP
const int ws_port = 8000;
const char* ws_path = "/api/v1/bins/ws/1";  // Bin ID: 1

WebSocketsClient webSocket;

// --- Pin Definitions ---
#define TRIG_PIN 12
#define ECHO_PIN 14
#define GAS_PIN 34
#define PIR_PIN 27
#define DHT_PIN 15
#define SERVO_PIN 13

#define DHTTYPE DHT11
DHT dht(DHT_PIN, DHTTYPE);
Servo lidServo;

// --- Global variables ---
unsigned long lastSendTime = 0;
const unsigned long sendInterval = 1000; // 1 second intervals

// Get distance from ultrasonic sensor (cm)
float getDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  long duration = pulseIn(ECHO_PIN, HIGH);
  float distance = duration * 0.034 / 2;
  return distance;
}

// Convert distance to fill level percentage
float calculateFillPercentage(float distance, float totalDepthCm = 40.0) {
  if (distance >= totalDepthCm) return 0.0;
  if (distance <= 5.0) return 100.0; // 5cm is absolute top limit
  return ((totalDepthCm - distance) / totalDepthCm) * 100.0;
}

// WebSocket Event Handler
void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
  switch(type) {
    case WStype_DISCONNECTED:
      Serial.println("[IoT] WebSocket Disconnected from EcoWatch Server");
      break;
    case WStype_CONNECTED:
      Serial.println("[IoT] WebSocket Connected to EcoWatch Server");
      break;
    case WStype_TEXT:
      Serial.printf("[IoT] Data Ingress: %s\n", payload);
      // Parse potential lid command from server
      StaticJsonDocument<200> doc;
      DeserializationError error = deserializeJson(doc, payload);
      if (!error) {
        bool openLid = doc["automatic_lid_opened"] | false;
        if (openLid) {
          Serial.println("[IoT] Motion detected. Opening lid...");
          lidServo.write(90); // 90 degrees open
          delay(4000);        // keep open for 4 seconds
          lidServo.write(0);  // close lid
        }
      }
      break;
  }
}

void setup() {
  Serial.begin(115200);
  
  // Pin modes
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(PIR_PIN, INPUT);
  pinMode(GAS_PIN, INPUT);
  
  // Actuators
  lidServo.attach(SERVO_PIN);
  lidServo.write(0); // closed
  
  // Sensors
  dht.begin();
  
  // Wi-Fi Connection
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n[IoT] Wi-Fi Connected!");
  Serial.print("[IoT] IP Address: ");
  Serial.println(WiFi.localIP());

  // WebSocket Server Setup
  webSocket.begin(ws_host, ws_port, ws_path);
  webSocket.onEvent(webSocketEvent);
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop();
  
  unsigned long now = millis();
  if (now - lastSendTime >= sendInterval) {
    lastSendTime = now;
    
    // Read raw sensor outputs
    float distance = getDistance();
    float fillLevel = calculateFillPercentage(distance);
    float weight = (100.0 - fillLevel) * 0.3; // simulated scale mapping depth to weight
    float temp = dht.readTemperature();
    float humid = dht.readHumidity();
    int rawGas = analogRead(GAS_PIN);
    float gasPpm = (rawGas / 4095.0) * 300.0; // normalize ESP32 12-bit ADC to MQ-135 ppm range
    
    // PIR sensor trigger
    bool pirMotion = digitalRead(PIR_PIN) == HIGH;
    
    // Local safety checks
    if (temp > 50.0 || gasPpm > 250.0) {
      Serial.println("[WARNING] Critical local bin temperature / smoke detected!");
    }
    
    // Auto lid trigger on local motion
    if (pirMotion) {
      lidServo.write(90);
      delay(3000);
      lidServo.write(0);
    }
    
    // Serialize telemetry JSON payload
    StaticJsonDocument<256> jsonDoc;
    jsonDoc["fill_level"] = fillLevel;
    jsonDoc["weight"] = weight;
    jsonDoc["temperature"] = isnan(temp) ? 24.5 : temp;
    jsonDoc["humidity"] = isnan(humid) ? 50.0 : humid;
    jsonDoc["smoke_level"] = gasPpm * 0.8;
    jsonDoc["gas_level"] = gasPpm;
    jsonDoc["pir_motion"] = pirMotion;
    
    String jsonString;
    serializeJson(jsonDoc, jsonString);
    
    // Send to FastAPI server
    if (WiFi.status() == WL_CONNECTED) {
      webSocket.sendTXT(jsonString);
      Serial.println("[IoT] Telemetry Stream Sent: " + jsonString);
    }
  }
}
