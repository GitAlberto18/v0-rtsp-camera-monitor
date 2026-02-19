#!/bin/bash
# ===========================================
# NVR Monitor - Script de instalacion para Debian
# ===========================================

set -e

echo "=========================================="
echo " NVR Monitor - Instalacion en Debian"
echo "=========================================="
echo ""

# 1. Actualizar sistema
echo "[1/5] Actualizando sistema..."
sudo apt update && sudo apt upgrade -y

# 2. Instalar Node.js 20+ (via NodeSource)
echo "[2/5] Instalando Node.js..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install -y nodejs
else
    echo "  Node.js ya esta instalado: $(node --version)"
fi

# 3. Instalar pnpm
echo "[3/5] Instalando pnpm..."
if ! command -v pnpm &> /dev/null; then
    npm install -g pnpm
else
    echo "  pnpm ya esta instalado: $(pnpm --version)"
fi

# 4. Instalar FFmpeg
echo "[4/5] Instalando FFmpeg..."
if ! command -v ffmpeg &> /dev/null; then
    sudo apt install -y ffmpeg
else
    echo "  FFmpeg ya esta instalado: $(ffmpeg -version | head -1)"
fi

# 5. Instalar dependencias del proyecto
echo "[5/5] Instalando dependencias del proyecto..."
pnpm install

# Crear directorios necesarios
mkdir -p data
mkdir -p public/streams
mkdir -p recordings

echo ""
echo "=========================================="
echo " Instalacion completada!"
echo "=========================================="
echo ""
echo " Para iniciar en modo desarrollo:"
echo "   pnpm dev"
echo ""
echo " Para iniciar en produccion:"
echo "   pnpm build"
echo "   pnpm start"
echo ""
echo " La app estara disponible en:"
echo "   http://localhost:3000"
echo ""
echo " Para acceder desde otro equipo en la red:"
echo "   http://$(hostname -I | awk '{print $1}'):3000"
echo ""
