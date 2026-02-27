terraform {
  required_providers {
    coder = {
      source  = "coder/coder"
      version = "~> 0.17.0"
    }
  }
}

provider "coder" {}

data "coder_workspace" "me" {}

# =========================================================
# INTERACTIVE INTERFACE: SECURE CREDENTIALS (Order 1)
# Masks the input so judges/researchers can safely paste tokens
# =========================================================
data "coder_parameter" "github_token" {
  name         = "github_token"
  display_name = "GitHub Personal Access Token"
  description  = "Securely clone the cardio-sense repository. Input is masked for security."
  type         = "string"
  order        = 1
  
  styling = jsonencode({
    "masked" = true
  })
}

# =========================================================
# INTERACTIVE INTERFACE: DYNAMIC HARDWARE (Order 2)
# Mutable dropdown allowing users to switch hardware on restart
# =========================================================
data "coder_parameter" "hardware_allocation" {
  name         = "hardware_allocation"
  display_name = "Compute Hardware Profile"
  description  = "Select the instance type. Choose GPU if you intend to retrain the acoustic CNN model."
  type         = "string"
  default      = "cpu_standard"
  mutable      = true
  order        = 2

  option {
    name  = "Standard Clinical Testing (2 Cores, 4GB RAM)"
    value = "cpu_standard"
  }
  
  option {
    name  = "Model Retraining / GPU (NVIDIA T4, 16GB VRAM)"
    value = "gpu_accelerated"
  }
}

# =========================================================
# WORKSPACE AGENT & AUTOMATED SETUP SCRIPT
# =========================================================
resource "coder_agent" "main" {
  arch           = "amd64"
  os             = "linux"
  startup_script = <<-EOT
    #!/bin/bash
    set -e

    echo "🚀 Provisioning cardio-sense Clinical Research Environment..."

    # 1. Authenticate and clone the code safely
    echo "Cloning repository..."
    git clone https://${data.coder_parameter.github_token.value}@github.com/your-username/cardio-sense.git ~/cardio-sense

    # 2. Install System Dependencies for Audio Processing
    echo "Installing FFmpeg for webm-to-wav conversion..."
    sudo apt-get update && sudo apt-get install -y ffmpeg

    # 3. Setup the Python / FastAPI Backend
    echo "Setting up Python Deep Learning Backend..."
    cd ~/cardio-sense/backend
    python3 -m venv venv
    source venv/bin/activate
    pip install fastapi uvicorn librosa tensorflow python-multipart

    # 4. Setup the Next.js Frontend
    echo "Setting up Next.js UI..."
    cd ~/cardio-sense/frontend
    npm install

    echo "✅ Workspace Ready! The cardio-sense environment is fully reproducible."
  EOT
}