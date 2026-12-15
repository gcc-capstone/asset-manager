/**
 * In-memory stand-in for the outage API, used when VITE_API_URL is not set.
 * Data is based on the ui-prototype sample data. Created outages last until the page is reloaded.
 */
import type { NewOutage, Outage, Tag, Unit } from "../types/outage"

const units: Unit[] = [
    { id: "unit-beaver-1", plantId: "plant-beaver", plantName: "Beaver Valley Nuclear Generating Station", name: "Unit 1" },
    { id: "unit-beaver-2", plantId: "plant-beaver", plantName: "Beaver Valley Nuclear Generating Station", name: "Unit 2" },
    { id: "unit-limerick-1", plantId: "plant-limerick", plantName: "Limerick Generating Station", name: "Unit 1" },
    { id: "unit-limerick-2", plantId: "plant-limerick", plantName: "Limerick Generating Station", name: "Unit 2" },
    { id: "unit-susquehanna-1", plantId: "plant-susquehanna", plantName: "Susquehanna Steam Electric Station", name: "Unit 1" },
    { id: "unit-keystone-1", plantId: "plant-keystone", plantName: "Keystone Generating Station", name: "Unit 1" },
]

/** Tags as stored here: the API's Tag plus which unit it's on (the API doesn't send that) */
const tags: (Tag & { unitId: string })[] = [
    { id: "tag-bv1-1", unitId: "unit-beaver-1", tagNumber: "1SGG-PCV-0004" },
    { id: "tag-bv1-2", unitId: "unit-beaver-1", tagNumber: "1SGG-PCV-0005" },
    { id: "tag-bv1-3", unitId: "unit-beaver-1", tagNumber: "1FWS-FCV-0478" },
    { id: "tag-bv2-1", unitId: "unit-beaver-2", tagNumber: "2SGG-PCV-0004" },
    { id: "tag-bv2-2", unitId: "unit-beaver-2", tagNumber: "2FWS-FCV-0478" },
    { id: "tag-lim1-1", unitId: "unit-limerick-1", tagNumber: "1-HV-041-1F022A" },
    { id: "tag-lim1-2", unitId: "unit-limerick-1", tagNumber: "1-HV-041-1F022B" },
    { id: "tag-lim2-1", unitId: "unit-limerick-2", tagNumber: "2-HV-041-2F022A" },
    { id: "tag-lim2-2", unitId: "unit-limerick-2", tagNumber: "2-HV-041-2F022B" },
    { id: "tag-lim2-3", unitId: "unit-limerick-2", tagNumber: "2-PSV-041-2F013" },
    { id: "tag-sus1-1", unitId: "unit-susquehanna-1", tagNumber: "HV-141F022A" },
    { id: "tag-sus1-2", unitId: "unit-susquehanna-1", tagNumber: "HV-141F028A" },
    { id: "tag-key1-1", unitId: "unit-keystone-1", tagNumber: "K1-BFP-FCV-101" },
]

function tagsById(ids: string[]): Tag[] {
    return tags.filter(tag => ids.includes(tag.id)).map(({ id, tagNumber }) => ({ id, tagNumber }))
}

/** Adds the unit and plant fields that GET /outages joins in */
function withUnit(outage: Omit<Outage, "unitName" | "plantId" | "plantName">): Outage {
    const unit = units.find(candidate => candidate.id === outage.unitId)
    return { ...outage, unitName: unit?.name ?? "", plantId: unit?.plantId ?? "", plantName: unit?.plantName ?? "" }
}

const seedOutages: Omit<Outage, "unitName" | "plantId" | "plantName">[] = [
    {
        id: "outage-beaver-unit-1", unitId: "unit-beaver-1", startDate: "2026-10-26", endDate: "2026-11-20", type: "Major",
        description: "Unit 1 refueling outage", flag: "Waiting on parts",
        tags: tagsById(["tag-bv1-1", "tag-bv1-2"]),
    },
    {
        id: "outage-beaver-unit-2", unitId: "unit-beaver-2", startDate: "2027-04-12", endDate: "2027-05-07", type: "Major",
        description: "Unit 2 refueling outage", flag: null,
        tags: tagsById(["tag-bv2-1", "tag-bv2-2"]),
    },
    {
        id: "outage-limerick-condenser", unitId: "unit-limerick-1", startDate: "2026-11-09", endDate: "2026-11-13", type: "Minor",
        description: "Condenser maintenance", flag: null,
        tags: tagsById(["tag-lim1-1"]),
    },
    {
        id: "outage-limerick-unit-2", unitId: "unit-limerick-2", startDate: "2027-03-15", endDate: "2027-04-09", type: "Major",
        description: "Unit 2 refueling outage", flag: null,
        tags: tagsById(["tag-lim2-1", "tag-lim2-2", "tag-lim2-3"]),
    },
    {
        id: "outage-susquehanna-unit-1", unitId: "unit-susquehanna-1", startDate: "2027-02-01", endDate: "2027-03-05", type: "Major",
        description: "Unit 1 refueling outage", flag: null,
        tags: tagsById(["tag-sus1-1", "tag-sus1-2"]),
    },
    {
        id: "outage-keystone-boiler", unitId: "unit-keystone-1", startDate: "2026-12-07", endDate: "2026-12-18", type: "Minor",
        description: "Boiler tube repair", flag: null,
        tags: [],
    },
]

const outages: Outage[] = seedOutages.map(withUnit)

/** Resolves after a short delay so loading states show up like they would with a real server */
function respond<T>(value: T): Promise<T> {
    return new Promise(resolve => setTimeout(() => resolve(structuredClone(value)), 250))
}

export function fetchUnits(): Promise<Unit[]> {
    return respond(units)
}

export function fetchUnitTags(unitId: string): Promise<Tag[]> {
    return respond(tags.filter(tag => tag.unitId === unitId).map(({ id, tagNumber }) => ({ id, tagNumber })))
}

export function fetchOutages(unitId?: string): Promise<Outage[]> {
    return respond(unitId ? outages.filter(outage => outage.unitId === unitId) : outages)
}

export function createOutage(input: NewOutage): Promise<Outage> {
    const outage = withUnit({
        id: crypto.randomUUID(),
        unitId: input.unitId,
        startDate: input.startDate,
        endDate: input.endDate,
        type: input.type,
        description: input.description,
        flag: input.flag,
        tags: tagsById(input.tagIds),
    })
    outages.push(outage)
    return respond(outage)
}

export function updateOutageFlag(outageId: string, flag: string | null): Promise<Outage> {
    const outage = outages.find(candidate => candidate.id === outageId)
    if (!outage) return Promise.reject(new Error("Outage not found"))
    outage.flag = flag
    return respond(outage)
}
