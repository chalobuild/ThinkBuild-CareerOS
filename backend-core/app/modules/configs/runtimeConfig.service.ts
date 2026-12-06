// Get all envs and return to UI from an API

export default function getAllConfigs(){
    const envs = process.env;
    const uiEnvs = Object.fromEntries(
        Object.entries(envs).filter(([key])=> key.startsWith('VITE_'))
    );
    return uiEnvs;
}