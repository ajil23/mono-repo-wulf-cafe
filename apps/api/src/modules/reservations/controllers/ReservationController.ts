import { inject, injectable } from "tsyringe";
import { ReservationService } from "../services/ReservationService";
import { NextFunction, Request, Response } from "express";
import {
  UpdateReservationDTO,
  ReservationSearchFiltersDTO,
  CreateReservationWithOrderDTO,
  UpdateReservationStatusDTO,
  ConfirmReservationArrivalDTO,
  CancelReservationDTO,
  ModifyReservationDTO,
} from "../dtos/ReservationDTOs";
import logger from "../../../common/utils/logger";

@injectable()
export class ReservationController {
  constructor(
    @inject(ReservationService) private reservationService: ReservationService
  ) {}

  async createReservationWithOrder(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: CreateReservationWithOrderDTO = req.body;

      const result = await this.reservationService.createReservationWithOrder(
        data
      );
      logger.info(`Reservation with order created successfully`, {
        reservationId: result.reservation.id,
        orderId: result.order.id,
      });

      return res.status(201).json({
        message: "Reservation with order created successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getReservationById(req: Request, res: Response, next: NextFunction) {
    try {
      const { reservationId } = req.params;

      const result = await this.reservationService.getReservationById(
        Number(reservationId)
      );
      logger.info(`Reservation retrieved successfully`, {
        reservationId: Number(reservationId),
      });

      return res.status(200).json({
        message: "Reservation retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getReservationsWithFilters(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

      // Collect query parameters for filters
      const filters: ReservationSearchFiltersDTO = {};

      if (req.query.status) filters.status = req.query.status as string;
      if (req.query.dateFrom)
        filters.dateFrom = new Date(req.query.dateFrom as string);
      if (req.query.dateTo)
        filters.dateTo = new Date(req.query.dateTo as string);
      if (req.query.customerName)
        filters.customerName = req.query.customerName as string;
      if (req.query.customerPhone)
        filters.customerPhone = req.query.customerPhone as string;
      if (req.query.customerEmail)
        filters.customerEmail = req.query.customerEmail as string;
      if (req.query.personCount)
        filters.personCount = parseInt(req.query.personCount as string);
      if (req.query.tableId)
        filters.tableId = parseInt(req.query.tableId as string);

      const result = await this.reservationService.getReservationsWithFilters(
        filters,
        page,
        limit
      );
      logger.info(`Reservations retrieved successfully`, {
        count: result.data.length,
      });

      return res.status(200).json({
        message: "Reservations retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const { reservationId } = req.params;
      const data: UpdateReservationDTO = req.body;

      const result = await this.reservationService.updateReservation(
        Number(reservationId),
        data
      );
      logger.info(`Reservation updated successfully`, {
        reservationId: Number(reservationId),
      });

      return res.status(200).json({
        message: "Reservation updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async modifyReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const data: ModifyReservationDTO = req.body;

      const result = await this.reservationService.modifyReservation(data);
      logger.info(`Reservation modified successfully`, {
        reservationId: data.reservationId,
      });

      return res.status(200).json({
        message: "Reservation modified successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateReservationStatus(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data: UpdateReservationStatusDTO = req.body;

      const result = await this.reservationService.updateReservationStatus(
        data
      );
      logger.info(`Reservation status updated successfully`, {
        reservationId: data.reservationId,
        newStatus: data.newStatus,
      });

      return res.status(200).json({
        message: "Reservation status updated successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async confirmReservationArrival(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const reservationId = Number(req.params.reservationId);
      const data: ConfirmReservationArrivalDTO = {
        ...req.body,
        reservationId,
      };

      console.log("ConfirmArrival BODY:", req.body);

      const result = await this.reservationService.confirmReservationArrival(
        data
      );
      logger.info(`Reservation arrival confirmed successfully`, {
        reservationId: data.reservationId,
      });

      return res.status(200).json({
        message: "Reservation arrival confirmed successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async cancelReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const data: CancelReservationDTO = req.body;

      await this.reservationService.cancelReservation(data);
      logger.info(`Reservation canceled successfully`, {
        reservationId: data.reservationId,
      });

      return res.status(200).json({
        message: "Reservation canceled successfully",
      });
    } catch (error) {
      next(error);
    }
  }

  async checkAvailability(req: Request, res: Response, next: NextFunction) {
    try {
      const { dateFrom, dateTo, personCount } = req.query;

      const result = await this.reservationService.checkAvailability(
        new Date(dateFrom as string),
        dateTo ? new Date(dateTo as string) : undefined,
        parseInt(personCount as string)
      );
      logger.info(`Reservation availability checked successfully`, {
        dateFrom: dateFrom as string,
        personCount: personCount as string,
      });

      return res.status(200).json({
        message: "Reservation availability retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await this.reservationService.getDashboard();
      logger.info(`Reservation dashboard data retrieved`);

      return res.status(200).json({
        message: "Reservation dashboard data retrieved successfully",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}
