export namespace domain {
	
	export class BandReading {
	    band: string;
	    wavelength: number;
	    reflectance: number;
	    saturated: boolean;
	
	    static createFrom(source: any = {}) {
	        return new BandReading(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.band = source["band"];
	        this.wavelength = source["wavelength"];
	        this.reflectance = source["reflectance"];
	        this.saturated = source["saturated"];
	    }
	}
	export class BudgetItem {
	    label: string;
	    ms: number;
	    comment: string;
	
	    static createFrom(source: any = {}) {
	        return new BudgetItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.label = source["label"];
	        this.ms = source["ms"];
	        this.comment = source["comment"];
	    }
	}
	export class Certificate {
	    id: string;
	    carcassId: string;
	    species: string;
	    class: number;
	    classLabel: string;
	    score: number;
	    timestamp: number;
	    origin: string;
	    model: string;
	    simulated: boolean;
	    payloadSha256: string;
	    signature: string;
	    publicKey: string;
	    keyId: string;
	
	    static createFrom(source: any = {}) {
	        return new Certificate(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.carcassId = source["carcassId"];
	        this.species = source["species"];
	        this.class = source["class"];
	        this.classLabel = source["classLabel"];
	        this.score = source["score"];
	        this.timestamp = source["timestamp"];
	        this.origin = source["origin"];
	        this.model = source["model"];
	        this.simulated = source["simulated"];
	        this.payloadSha256 = source["payloadSha256"];
	        this.signature = source["signature"];
	        this.publicKey = source["publicKey"];
	        this.keyId = source["keyId"];
	    }
	}
	export class Classification {
	    class: number;
	    classLabel: string;
	    probabilities: number[];
	    confidence: number;
	    expected: number;
	    model: string;
	    featureDim: number;
	
	    static createFrom(source: any = {}) {
	        return new Classification(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.class = source["class"];
	        this.classLabel = source["classLabel"];
	        this.probabilities = source["probabilities"];
	        this.confidence = source["confidence"];
	        this.expected = source["expected"];
	        this.model = source["model"];
	        this.featureDim = source["featureDim"];
	    }
	}
	export class GLCM {
	    contrast: number;
	    homogeneity: number;
	    energy: number;
	    correlation: number;
	
	    static createFrom(source: any = {}) {
	        return new GLCM(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.contrast = source["contrast"];
	        this.homogeneity = source["homogeneity"];
	        this.energy = source["energy"];
	        this.correlation = source["correlation"];
	    }
	}
	export class RegionFeatures {
	    pose: number;
	    region: string;
	    fatCoverage: number;
	    lab: number[];
	    ndi: number;
	    glcm: GLCM;
	    spectrum: BandReading[];
	    seed: number;
	
	    static createFrom(source: any = {}) {
	        return new RegionFeatures(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.pose = source["pose"];
	        this.region = source["region"];
	        this.fatCoverage = source["fatCoverage"];
	        this.lab = source["lab"];
	        this.ndi = source["ndi"];
	        this.glcm = this.convertValues(source["glcm"], GLCM);
	        this.spectrum = this.convertValues(source["spectrum"], BandReading);
	        this.seed = source["seed"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Pose {
	    index: number;
	    region: string;
	    label: string;
	    tcp: number[];
	    joints: number[];
	    moveMs: number;
	    captureMs: number;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new Pose(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.index = source["index"];
	        this.region = source["region"];
	        this.label = source["label"];
	        this.tcp = source["tcp"];
	        this.joints = source["joints"];
	        this.moveMs = source["moveMs"];
	        this.captureMs = source["captureMs"];
	        this.status = source["status"];
	    }
	}
	export class Stage {
	    id: string;
	    label: string;
	    budgetMs: number;
	    actualMs: number;
	    elapsedMs: number;
	    status: string;
	
	    static createFrom(source: any = {}) {
	        return new Stage(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	        this.budgetMs = source["budgetMs"];
	        this.actualMs = source["actualMs"];
	        this.elapsedMs = source["elapsedMs"];
	        this.status = source["status"];
	    }
	}
	export class Carcass {
	    id: string;
	    tag: string;
	    lot: string;
	    species: string;
	    origin: string;
	    hotWeightKg: number;
	    lengthMm: number;
	    enteredAt: number;
	    finishedAt: number;
	    status: string;
	    stages: Stage[];
	    poses: Pose[];
	    currentPose: number;
	    regions: RegionFeatures[];
	    result?: Classification;
	    cycleMs: number;
	    certificate?: Certificate;
	    flags: string[];
	    seed: number;
	    image: string;
	
	    static createFrom(source: any = {}) {
	        return new Carcass(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.tag = source["tag"];
	        this.lot = source["lot"];
	        this.species = source["species"];
	        this.origin = source["origin"];
	        this.hotWeightKg = source["hotWeightKg"];
	        this.lengthMm = source["lengthMm"];
	        this.enteredAt = source["enteredAt"];
	        this.finishedAt = source["finishedAt"];
	        this.status = source["status"];
	        this.stages = this.convertValues(source["stages"], Stage);
	        this.poses = this.convertValues(source["poses"], Pose);
	        this.currentPose = source["currentPose"];
	        this.regions = this.convertValues(source["regions"], RegionFeatures);
	        this.result = this.convertValues(source["result"], Classification);
	        this.cycleMs = source["cycleMs"];
	        this.certificate = this.convertValues(source["certificate"], Certificate);
	        this.flags = source["flags"];
	        this.seed = source["seed"];
	        this.image = source["image"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CarcassSummary {
	    id: string;
	    tag: string;
	    lot: string;
	    species: string;
	    hotWeightKg: number;
	    status: string;
	    class: number;
	    confidence: number;
	    cycleMs: number;
	    enteredAt: number;
	    finishedAt: number;
	    flags: string[];
	    seed: number;
	    image: string;
	
	    static createFrom(source: any = {}) {
	        return new CarcassSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.tag = source["tag"];
	        this.lot = source["lot"];
	        this.species = source["species"];
	        this.hotWeightKg = source["hotWeightKg"];
	        this.status = source["status"];
	        this.class = source["class"];
	        this.confidence = source["confidence"];
	        this.cycleMs = source["cycleMs"];
	        this.enteredAt = source["enteredAt"];
	        this.finishedAt = source["finishedAt"];
	        this.flags = source["flags"];
	        this.seed = source["seed"];
	        this.image = source["image"];
	    }
	}
	
	
	
	export class RegionDef {
	    id: string;
	    label: string;
	    frac: number;
	    fatBias: number;
	
	    static createFrom(source: any = {}) {
	        return new RegionDef(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.label = source["label"];
	        this.frac = source["frac"];
	        this.fatBias = source["fatBias"];
	    }
	}
	export class Geometry {
	    railZ: number;
	    hookDrop: number;
	    carcassX: number;
	    carcassLen: number;
	    pedestalZ: number;
	    shoulderZ: number;
	    l2: number;
	    l3: number;
	    lw: number;
	    workDist: number;
	    regions: RegionDef[];
	
	    static createFrom(source: any = {}) {
	        return new Geometry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.railZ = source["railZ"];
	        this.hookDrop = source["hookDrop"];
	        this.carcassX = source["carcassX"];
	        this.carcassLen = source["carcassLen"];
	        this.pedestalZ = source["pedestalZ"];
	        this.shoulderZ = source["shoulderZ"];
	        this.l2 = source["l2"];
	        this.l3 = source["l3"];
	        this.lw = source["lw"];
	        this.workDist = source["workDist"];
	        this.regions = this.convertValues(source["regions"], RegionDef);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ImageRegion {
	    id: string;
	    cx: number;
	    cy: number;
	    halfW: number;
	    coverage: number;
	
	    static createFrom(source: any = {}) {
	        return new ImageRegion(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.cx = source["cx"];
	        this.cy = source["cy"];
	        this.halfW = source["halfW"];
	        this.coverage = source["coverage"];
	    }
	}
	export class ImageInfo {
	    id: string;
	    source: string;
	    w: number;
	    h: number;
	    coverage: number;
	    fatRgb: number[];
	    muscleRgb: number[];
	    regions: ImageRegion[];
	
	    static createFrom(source: any = {}) {
	        return new ImageInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.source = source["source"];
	        this.w = source["w"];
	        this.h = source["h"];
	        this.coverage = source["coverage"];
	        this.fatRgb = source["fatRgb"];
	        this.muscleRgb = source["muscleRgb"];
	        this.regions = this.convertValues(source["regions"], ImageRegion);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class KPIs {
	    classified: number;
	    review: number;
	    throughputHr: number;
	    cycleP50Ms: number;
	    cycleP95Ms: number;
	    classCounts: number[];
	    meanConfidence: number;
	    overLimit: number;
	
	    static createFrom(source: any = {}) {
	        return new KPIs(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.classified = source["classified"];
	        this.review = source["review"];
	        this.throughputHr = source["throughputHr"];
	        this.cycleP50Ms = source["cycleP50Ms"];
	        this.cycleP95Ms = source["cycleP95Ms"];
	        this.classCounts = source["classCounts"];
	        this.meanConfidence = source["meanConfidence"];
	        this.overLimit = source["overLimit"];
	    }
	}
	export class LEDState {
	    band: string;
	    wavelength: number;
	    function: string;
	
	    static createFrom(source: any = {}) {
	        return new LEDState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.band = source["band"];
	        this.wavelength = source["wavelength"];
	        this.function = source["function"];
	    }
	}
	export class LogEntry {
	    ts: number;
	    level: string;
	    source: string;
	    message: string;
	    ref: string;
	
	    static createFrom(source: any = {}) {
	        return new LogEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.ts = source["ts"];
	        this.level = source["level"];
	        this.source = source["source"];
	        this.message = source["message"];
	        this.ref = source["ref"];
	    }
	}
	export class ModelInfo {
	    id: string;
	    name: string;
	    family: string;
	    inferenceMs: number;
	    status: string;
	    note: string;
	
	    static createFrom(source: any = {}) {
	        return new ModelInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.family = source["family"];
	        this.inferenceMs = source["inferenceMs"];
	        this.status = source["status"];
	        this.note = source["note"];
	    }
	}
	
	
	
	export class RobotState {
	    joints: number[];
	    tcp: number[];
	    moving: boolean;
	    targetPose: number;
	    captureSeq: number;
	
	    static createFrom(source: any = {}) {
	        return new RobotState(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.joints = source["joints"];
	        this.tcp = source["tcp"];
	        this.moving = source["moving"];
	        this.targetPose = source["targetPose"];
	        this.captureSeq = source["captureSeq"];
	    }
	}
	export class SpeciesProfile {
	    species: string;
	    label: string;
	    prefix: string;
	    lineRateHr: number;
	    cycleLimitS: number;
	    lengthMm: number[];
	    weightKg: number[];
	    moveScale: number;
	
	    static createFrom(source: any = {}) {
	        return new SpeciesProfile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.species = source["species"];
	        this.label = source["label"];
	        this.prefix = source["prefix"];
	        this.lineRateHr = source["lineRateHr"];
	        this.cycleLimitS = source["cycleLimitS"];
	        this.lengthMm = source["lengthMm"];
	        this.weightKg = source["weightKg"];
	        this.moveScale = source["moveScale"];
	    }
	}
	export class Station {
	    name: string;
	    line: string;
	    shift: string;
	    origin: string;
	    profile: SpeciesProfile;
	    taktS: number;
	    capacityHr: number;
	    model: string;
	    keyId: string;
	    budgetMs: number;
	
	    static createFrom(source: any = {}) {
	        return new Station(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.line = source["line"];
	        this.shift = source["shift"];
	        this.origin = source["origin"];
	        this.profile = this.convertValues(source["profile"], SpeciesProfile);
	        this.taktS = source["taktS"];
	        this.capacityHr = source["capacityHr"];
	        this.model = source["model"];
	        this.keyId = source["keyId"];
	        this.budgetMs = source["budgetMs"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Snapshot {
	    now: number;
	    running: boolean;
	    speed: number;
	    phase: string;
	    railPhase: number;
	    cycleMs: number;
	    station: Station;
	    current?: Carcass;
	    queue: CarcassSummary[];
	    recent: CarcassSummary[];
	    robot: RobotState;
	    kpis: KPIs;
	
	    static createFrom(source: any = {}) {
	        return new Snapshot(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.now = source["now"];
	        this.running = source["running"];
	        this.speed = source["speed"];
	        this.phase = source["phase"];
	        this.railPhase = source["railPhase"];
	        this.cycleMs = source["cycleMs"];
	        this.station = this.convertValues(source["station"], Station);
	        this.current = this.convertValues(source["current"], Carcass);
	        this.queue = this.convertValues(source["queue"], CarcassSummary);
	        this.recent = this.convertValues(source["recent"], CarcassSummary);
	        this.robot = this.convertValues(source["robot"], RobotState);
	        this.kpis = this.convertValues(source["kpis"], KPIs);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	
	
	export class SystemInfo {
	    geometry: Geometry;
	    images: ImageInfo[];
	    leds: LEDState[];
	    muscleRef: number[];
	    fatRef: number[];
	    species: SpeciesProfile[];
	    models: ModelInfo[];
	    budget: BudgetItem[];
	    poseLabels: string[];
	    classLabels: string[];
	    classDesc: string[];
	    reachMm: number;
	    reqReachMm: number[];
	    payloadKg: number;
	    jointLimits: number[][];
	
	    static createFrom(source: any = {}) {
	        return new SystemInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.geometry = this.convertValues(source["geometry"], Geometry);
	        this.images = this.convertValues(source["images"], ImageInfo);
	        this.leds = this.convertValues(source["leds"], LEDState);
	        this.muscleRef = source["muscleRef"];
	        this.fatRef = source["fatRef"];
	        this.species = this.convertValues(source["species"], SpeciesProfile);
	        this.models = this.convertValues(source["models"], ModelInfo);
	        this.budget = this.convertValues(source["budget"], BudgetItem);
	        this.poseLabels = source["poseLabels"];
	        this.classLabels = source["classLabels"];
	        this.classDesc = source["classDesc"];
	        this.reachMm = source["reachMm"];
	        this.reqReachMm = source["reqReachMm"];
	        this.payloadKg = source["payloadKg"];
	        this.jointLimits = source["jointLimits"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class VerifyResult {
	    valid: boolean;
	    hashMatch: boolean;
	    signatureValid: boolean;
	    recomputed: string;
	    detail: string;
	
	    static createFrom(source: any = {}) {
	        return new VerifyResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.valid = source["valid"];
	        this.hashMatch = source["hashMatch"];
	        this.signatureValid = source["signatureValid"];
	        this.recomputed = source["recomputed"];
	        this.detail = source["detail"];
	    }
	}

}

