import {beforeEach,describe,expect,it,vi} from "vitest";
import {fireEvent,render,screen} from "@testing-library/react";
import {FacilityLocation} from "./FacilityLocation";
import {PendingFacilityPreview} from "./PendingFacilityPreview";
import {facilityDirectionsHref} from "@/lib/data/facility-directions";
import type {FacilitySummary} from "@/lib/data/contracts";
import messages from "../../../messages/en/discover.json";

const {map}=vi.hoisted(()=>({map:vi.fn()}));
vi.mock("@/components/map/FacilityMap",()=>({FacilityMap:(props:unknown)=>{map(props);return <div data-testid="real-map-boundary"/>;}}));
vi.mock("next-intl",()=>({useTranslations:()=> (key:string)=>messages.location[key as keyof typeof messages.location]}));
vi.mock("next-intl/server",()=>({getTranslations:async(namespace:string)=>Object.assign((key:string)=>namespace==="discover.location"?messages.location[key as keyof typeof messages.location]:namespace==="discover.pending"?messages.pending[key as keyof typeof messages.pending]:key,{has:()=>false})}));
const facility:FacilitySummary={facilityId:"synthetic-facility",slug:"synthetic-facility",name:"Synthetic facility",ownerId:null,area:"Synthetic area",district:"Dhaka",division:"Dhaka",sports:["football"],amenities:[],verifiedType:"commercial_turf",verificationStatus:"pending_verification",ratingAvg:null,priceFrom:null,currency:"BDT",imageUrl:null,displayAddress:"Synthetic Road 1 & 2, Dhaka",businessPhone:"+8801000000000"};
beforeEach(()=>{vi.clearAllMocks();vi.unstubAllGlobals();});
describe("facility maps, directions and actual details",()=>{
 it("requires verified coordinates and never substitutes an address destination",()=>{
  expect(facilityDirectionsHref(facility)).toBeNull();
  expect(new URL(facilityDirectionsHref({...facility,verifiedCoordinates:{lat:23.7,lng:90.4}})!).searchParams.get("destination")).toBe("23.7,90.4");
  expect(facilityDirectionsHref({})).toBeNull();
 });
 it("centers the internal map on the selected verified facility",()=>{
  render(<FacilityLocation facility={{...facility,verifiedCoordinates:{lat:23.7,lng:90.4}}}/>);
  expect(map).toHaveBeenCalledWith(expect.objectContaining({center:{lat:23.7,lng:90.4},selectedMarkerId:facility.facilityId,zoom:16}));
 });
 it("does not geocode or turn provider guesses into facility markers",()=>{
  const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
  render(<FacilityLocation facility={facility}/>);
  expect(screen.getByText(messages.location.not_verified)).toBeInTheDocument();expect(map).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled();
 });
 it("updates the selected stored pin when a different facility is supplied",()=>{
  const {rerender}=render(<FacilityLocation facility={facility}/>);
  rerender(<FacilityLocation facility={{...facility,facilityId:"synthetic-other",verifiedCoordinates:{lat:24,lng:91}}}/>);
  expect(map).toHaveBeenLastCalledWith(expect.objectContaining({selectedMarkerId:"synthetic-other",center:{lat:24,lng:91}}));
 });
 it("Location opens Google Maps for that turf in a new tab, by verified coordinates",async()=>{
  render(await PendingFacilityPreview({facility:{...facility,verifiedCoordinates:{lat:23.7,lng:90.4}},locale:"en"}));
  const link=screen.getByRole("link",{name:messages.location.open});
  const url=new URL(link.getAttribute("href")!);
  expect(url.origin+url.pathname).toBe("https://www.google.com/maps/search/");
  expect(url.searchParams.get("query")).toBe("23.7,90.4");
  expect(link).toHaveAttribute("target","_blank");
  expect(link.getAttribute("rel")).toContain("noopener");
 });
 it("Location falls back to the stored name and address, with no map key and no geocoding",async()=>{
  const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
  render(await PendingFacilityPreview({facility,locale:"en"}));
  const link=screen.getByRole("link",{name:messages.location.open});
  const url=new URL(link.getAttribute("href")!);
  expect(url.searchParams.get("query")).toBe("Synthetic facility, Synthetic Road 1 & 2, Dhaka, Bangladesh");
  expect(url.searchParams.has("key")).toBe(false);
  expect(link).toHaveAttribute("target","_blank");
  expect(fetch).not.toHaveBeenCalled();
 });
 it("renders source contact fields, tel and new-tab verified directions while booking stays disabled",async()=>{
  render(await PendingFacilityPreview({facility:{...facility,verifiedCoordinates:{lat:23.7,lng:90.4}},locale:"en"}));
  expect(screen.getByText(facility.displayAddress!)).toBeInTheDocument();
  expect(screen.getByRole("link",{name:facility.businessPhone!})).toHaveAttribute("href",`tel:${facility.businessPhone}`);
  expect(screen.getByRole("link",{name:messages.location.directions})).toHaveAttribute("target","_blank");
  const unavailable=screen.getByRole("button",{name:messages.pending.booking_disabled});
  expect(unavailable).toHaveAttribute("aria-disabled","true");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  fireEvent.click(unavailable);
  expect(screen.getByRole("alert")).toHaveTextContent(messages.pending.booking_notice);
 });
});
