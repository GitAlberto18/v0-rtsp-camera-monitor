#!/bin/bash
# ============================================================
#  NVR Monitor - Script de instalacion completa para Debian
#  Ejecutar como root o con sudo:
#    chmod +x install.sh && sudo bash install.sh
# ============================================================

set -e

APP_DIR="/opt/nvr-monitor"
SERVICE_NAME="nvr-monitor"
PORT=3000

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

print_step() {
    echo -e "\n${CYAN}[$1/$2]${NC} $3"
}

print_ok() {
    echo -e "  ${GREEN}OK${NC} $1"
}

print_warn() {
    echo -e "  ${YELLOW}AVISO${NC} $1"
}

echo -e "${CYAN}"
echo "============================================================"
echo "  NVR Monitor - Instalacion automatica"
echo "  Sistema de vigilancia RTSP con grabacion continua"
echo "============================================================"
echo -e "${NC}"

# Comprobar que se ejecuta como root
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}ERROR: Ejecuta este script como root o con sudo${NC}"
    echo "  sudo bash install.sh"
    exit 1
fi

TOTAL_STEPS=8

# -------------------------------------------------------
# 1. Actualizar sistema
# -------------------------------------------------------
print_step 1 $TOTAL_STEPS "Actualizando repositorios del sistema..."
apt update -y
apt upgrade -y
print_ok "Sistema actualizado"

# -------------------------------------------------------
# 2. Instalar dependencias del sistema
# -------------------------------------------------------
print_step 2 $TOTAL_STEPS "Instalando dependencias del sistema (curl, git, ffmpeg)..."
apt install -y curl git ffmpeg rsync  # <--- AQUÍ AÑADES RSYNC
print_ok "curl $(curl --version | head -1 | awk '{print $2}')"
print_ok "git $(git --version | awk '{print $3}')"
print_ok "ffmpeg $(ffmpeg -version 2>&1 | head -1 | awk '{print $3}')"

# -------------------------------------------------------
# 3. Instalar Node.js 20
# -------------------------------------------------------
print_step 3 $TOTAL_STEPS "Instalando Node.js 20..."
if command -v node &> /dev/null; then
    NODE_VER=$(node --version)
    NODE_MAJOR=$(echo "$NODE_VER" | cut -d. -f1 | tr -d 'v')
    if [ "$NODE_MAJOR" -ge 20 ]; then
        print_ok "Node.js ya instalado: $NODE_VER"
    else
        print_warn "Node.js $NODE_VER es antiguo, instalando v20..."
        curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
        apt install -y nodejs
        print_ok "Node.js $(node --version)"
    fi
else
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt install -y nodejs
    print_ok "Node.js $(node --version)"
fi

# -------------------------------------------------------
# 4. Instalar pnpm
# -------------------------------------------------------
print_step 4 $TOTAL_STEPS "Instalando pnpm..."
if ! command -v pnpm &> /dev/null; then
    npm install -g pnpm
fi
print_ok "pnpm $(pnpm --version)"

# -------------------------------------------------------
# 5. Copiar proyecto a /opt/nvr-monitor
# -------------------------------------------------------
print_step 5 $TOTAL_STEPS "Instalando proyecto en ${APP_DIR}..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ "$SCRIPT_DIR" != "$APP_DIR" ]; then
    mkdir -p "$APP_DIR"
    # Copiar todo excepto node_modules y .next
    rsync -a --exclude='node_modules' --exclude='.next' --exclude='.git' "$SCRIPT_DIR/" "$APP_DIR/"
    print_ok "Proyecto copiado a ${APP_DIR}"
else
    print_ok "Proyecto ya esta en ${APP_DIR}"
fi

cd "$APP_DIR"

# Crear directorios de datos
mkdir -p data
mkdir -p public/streams
mkdir -p recordings

print_ok "Directorios de datos creados"

# -------------------------------------------------------
# 6. Instalar dependencias y compilar
# -------------------------------------------------------
print_step 6 $TOTAL_STEPS "Instalando dependencias del proyecto..."
cd "$APP_DIR"
pnpm install --frozen-lockfile 2>/dev/null || pnpm install
print_ok "Dependencias instaladas"

echo -e "  Compilando para produccion..."
pnpm build
print_ok "Proyecto compilado"

# -------------------------------------------------------
# 7. Crear servicio systemd
# -------------------------------------------------------
print_step 7 $TOTAL_STEPS "Configurando servicio del sistema..."

cat > /etc/systemd/system/${SERVICE_NAME}.service << EOF
[Unit]
Description=NVR Monitor - Sistema de Vigilancia RTSP
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=${APP_DIR}
ExecStart=$(which node) ${APP_DIR}/.next/standalone/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=${SERVICE_NAME}
Environment=NODE_ENV=production
Environment=PORT=${PORT}
Environment=HOSTNAME=0.0.0.0

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable ${SERVICE_NAME}
print_ok "Servicio ${SERVICE_NAME} registrado y habilitado al arranque"

# -------------------------------------------------------
# 8. Arrancar la aplicacion
# -------------------------------------------------------
print_step 8 $TOTAL_STEPS "Arrancando NVR Monitor..."
systemctl start ${SERVICE_NAME}

# Esperar a que el servicio levante
sleep 3

if systemctl is-active --quiet ${SERVICE_NAME}; then
    print_ok "Servicio activo y corriendo"
else
    print_warn "El servicio tardo en arrancar, comprobando..."
    sleep 5
    if systemctl is-active --quiet ${SERVICE_NAME}; then
        print_ok "Servicio activo"
    else
        echo -e "  ${RED}El servicio no arranco. Revisa los logs con:${NC}"
        echo "    journalctl -u ${SERVICE_NAME} -f"
    fi
fi

# -------------------------------------------------------
# Resumen final
# -------------------------------------------------------
LOCAL_IP=$(hostname -I | awk '{print $1}')

echo ""
echo -e "${GREEN}============================================================"
echo "  INSTALACION COMPLETADA"
echo "============================================================${NC}"
echo ""
echo -e "  La app esta corriendo en:"
echo -e "    ${CYAN}http://localhost:${PORT}${NC}"
echo -e "    ${CYAN}http://${LOCAL_IP}:${PORT}${NC}"
echo ""
echo -e "  Comandos utiles:"
echo -e "    ${YELLOW}sudo systemctl status ${SERVICE_NAME}${NC}   - Ver estado"
echo -e "    ${YELLOW}sudo systemctl stop ${SERVICE_NAME}${NC}     - Parar"
echo -e "    ${YELLOW}sudo systemctl start ${SERVICE_NAME}${NC}    - Iniciar"
echo -e "    ${YELLOW}sudo systemctl restart ${SERVICE_NAME}${NC}  - Reiniciar"
echo -e "    ${YELLOW}journalctl -u ${SERVICE_NAME} -f${NC}        - Ver logs en vivo"
echo ""
echo -e "  Grabaciones en: ${APP_DIR}/recordings/"
echo -e "  Datos en:       ${APP_DIR}/data/"
echo ""
